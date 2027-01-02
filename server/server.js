import { fileURLToPath } from "url";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createServer } from "http";
import { Server } from "socket.io";

const MenuItem = mongoose.model("MenuItem", new mongoose.Schema({
  name: String,
  price: Number
}));

const Order = mongoose.model("Order", new mongoose.Schema({
  table: { type: Number, required: true, min: 1 },
  items: [{ name: String, price: Number, qty: Number }],
  total: Number,
  status: { type: String, enum: ["New", "Preparing", "Served", "Cleared"], default: "New" },
  billRequested: { type: Boolean, default: false }
}, { timestamps: true }));

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(fileURLToPath(new URL("../client/dist", import.meta.url))));
const server = createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const notify = () => io.emit("orders-changed");

app.get("/api/menu", async (req, res) => res.json(await MenuItem.find()));

// Prices come from the database, so a customer cannot change them
app.post("/api/orders", async (req, res) => {
  const { table, items } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "Cart is empty" });
  const lines = [];
  for (const { id, qty } of items) {
    const item = await MenuItem.findById(id);
    if (!item || !Number.isInteger(qty) || qty < 1) return res.status(400).json({ error: "Invalid item" });
    lines.push({ name: item.name, price: item.price, qty });
  }
  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const order = await Order.create({ table, items: lines, total });
  notify();
  res.status(201).json(order);
});

app.get("/api/orders", async (req, res) =>
  res.json(await Order.find({ status: { $ne: "Cleared" } }).sort("createdAt")));

app.patch("/api/orders/:id/status", async (req, res) => {
  const order = await Order.findByIdAndUpdate(req.params.id, { status: req.body?.status },
    { returnDocument: "after", runValidators: true });
  if (!order) return res.status(404).json({ error: "Order not found" });
  notify();
  res.json(order);
});

// The bill covers every open order of one table
app.patch("/api/tables/:table/request-bill", async (req, res) => {
  await Order.updateMany({ table: req.params.table, status: { $ne: "Cleared" } }, { billRequested: true });
  notify();
  res.json({ ok: true });
});

app.patch("/api/tables/:table/clear", async (req, res) => {
  await Order.updateMany({ table: req.params.table }, { status: "Cleared" });
  notify();
  res.json({ ok: true });
});

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));

await mongoose.connect(process.env.MONGODB_URI);
if (await MenuItem.countDocuments() === 0) {
  await MenuItem.insertMany([
    ["Masala Chai", 80], ["Cold Coffee", 120], ["Tiramisu Cake", 180], ["Chocolate pastry", 120],
    ["Vanilla Pastry", 100], ["Cheesecake", 150], ["Ice cream", 80], ["Brownie", 110]
  ].map(([name, price]) => ({ name, price })));
}
const port = process.env.PORT || 5000;
server.listen(port, () => console.log("Server running on port " + port));

