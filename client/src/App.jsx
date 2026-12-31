
import { useEffect, useState } from "react";

const params = new URLSearchParams(window.location.search);
const table = Number(params.get("table")) || 1;

// "Masala Chai" uses public/images/masala-chai.jpg
const photo = name => `/images/${name.toLowerCase().replaceAll(" ", "-")}.jpg`;

async function api(path, method = "GET", body) {
  const res = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body)
  });
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

// Loads open orders and refreshes them every 5 seconds
function useOrders() {
  const [orders, setOrders] = useState([]);
  const refresh = () => api("/orders").then(setOrders).catch(() => {});
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, []);
  return [orders, refresh];
}

function Customer() {
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState({});
  const [message, setMessage] = useState("");
  const [orders, refresh] = useOrders();

  useEffect(() => {
    api("/menu").then(setMenu).catch(() => setMessage("Could not load the menu."));
  }, []);

  const change = (id, step) =>
    setCart(c => ({ ...c, [id]: Math.max(0, (c[id] || 0) + step) }));
  const lines = menu.filter(i => cart[i._id] > 0);
  const total = lines.reduce((sum, i) => sum + i.price * cart[i._id], 0);
  const mine = orders.filter(o => o.table === table);
  const bill = mine.reduce((sum, o) => sum + o.total, 0);
  const asked = mine.length > 0 && mine.every(o => o.billRequested);

  async function placeOrder() {
    try {
      await api("/orders", "POST", { table, items: lines.map(i => ({ id: i._id, qty: cart[i._id] })) });
      setCart({});
      setMessage("Order placed!");
      refresh();
    } catch {
      setMessage("Could not place the order. Try again.");
    }
  }

  async function requestBill() {
    try {
      await api(`/tables/${table}/request-bill`, "PATCH");
      refresh();
    } catch {
      setMessage("Could not request the bill. Try again.");
    }
  }

  return (
    <>
    <header><p>Welcome to our cozy cafe</p><h1>Bake &amp; Read</h1><p>Table {table}</p></header>
      
      <main className="shop">
        <section>
          <h2>Menu</h2>
          <div className="cards">
          {menu.map(i => (
            <div className="card" key={i._id}>
              <img src={photo(i.name)} alt={i.name} />
              <span className="info"><b>{i.name}</b><br />₹{i.price}</span>
              <button onClick={() => change(i._id, 1)}>Add</button>
            </div>
          ))}
          </div>
        </section>
        <section className="cart">
          <h2>Your cart</h2>
          {lines.map(i => (
            <div className="row" key={i._id}>
              <span>{i.name}</span>
              <span>
                <button onClick={() => change(i._id, -1)}>−</button> {cart[i._id]}{" "}
                <button onClick={() => change(i._id, 1)}>+</button>
              </span>
            </div>
          ))}
          <p><b>Total: ₹{total}</b></p>
          <button disabled={!lines.length} onClick={placeOrder}>Place order</button>
          <p role="status">{message}</p>

          {mine.length > 0 && (
            <>
              <h2>Your orders</h2>
              {mine.map(o => (
                <div className="row" key={o._id}>
                  <span>{o.items.map(x => `${x.qty} × ${x.name}`).join(", ")}</span>
                  <b>{o.status}</b>
                </div>
              ))}
              <p><b>Bill: ₹{bill}</b></p>
              <button disabled={asked} onClick={requestBill}>
                {asked ? "Staff are coming" : "Request Bill"}
              </button>
            </>
          )}
        </section>
      </main>
    </>
  );
}

function Staff() {
  const [orders, refresh] = useOrders();
  const update = (path, body) => api(path, "PATCH", body).then(refresh).catch(() => alert("Update failed"));
  const tables = [...new Set(orders.map(o => o.table))];

  return (
    <>
      <header><h1>Staff dashboard</h1></header>
      <main>
        {!tables.length && <p>No open orders.</p>}
        {tables.map(t => {
          const list = orders.filter(o => o.table === t);
          return (
            <section key={t}>
              <h2>Table {t}</h2>
              {list.some(o => o.billRequested) && <p className="alert">Wants the bill</p>}
              {list.map(o => (
                <div className="row" key={o._id}>
                  <span>{o.items.map(x => `${x.qty} × ${x.name}`).join(", ")}<br /><b>{o.status}</b></span>
                  <span>
                    <button onClick={() => update(`/orders/${o._id}/status`, { status: "Preparing" })}>Preparing</button>{" "}
                    <button onClick={() => update(`/orders/${o._id}/status`, { status: "Served" })}>Served</button>
                  </span>
                </div>
              ))}
              <p><b>Total: ₹{list.reduce((s, o) => s + o.total, 0)}</b></p>
              <button onClick={() => update(`/tables/${t}/clear`)}>Paid, clear table</button>
            </section>
          );
        })}
      </main>
    </>
  );
}

export default function App() {
  return params.get("page") === "staff" ? <Staff /> : <Customer />;
}