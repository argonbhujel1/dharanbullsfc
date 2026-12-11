import os, sqlite3
from functools import wraps
from flask import Flask, render_template, request, jsonify, session, redirect, url_for, flash
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "dharan-bulls-change-this-secret")
DB = os.environ.get("DB_PATH", "dharan_bulls.db")
DEFAULT_ADMIN = os.environ.get("ADMIN_USERNAME", "admin@dharanbulls")
DEFAULT_PASSWORD = os.environ.get("ADMIN_PASSWORD", "bullsadmin@123")

def db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with db() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT);
        CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, position TEXT DEFAULT '', number INTEGER DEFAULT 0, nationality TEXT DEFAULT 'Nepal', photo TEXT DEFAULT '', bio TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS matches(id INTEGER PRIMARY KEY AUTOINCREMENT, opponent TEXT NOT NULL, competition TEXT DEFAULT 'Nepal Football League', match_date TEXT DEFAULT '', venue TEXT DEFAULT '', home_score INTEGER, away_score INTEGER, status TEXT DEFAULT 'Upcoming');
        CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, excerpt TEXT DEFAULT '', image TEXT DEFAULT '', published TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS sponsors(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, logo TEXT DEFAULT '', website TEXT DEFAULT '', tier TEXT DEFAULT 'Partner');
        CREATE TABLE IF NOT EXISTS gallery(id INTEGER PRIMARY KEY AUTOINCREMENT, image TEXT NOT NULL, caption TEXT DEFAULT '');
        """)
        admin = con.execute("SELECT id FROM admins WHERE username=?", (DEFAULT_ADMIN,)).fetchone()
        if not admin:
            con.execute("INSERT INTO admins(username,password) VALUES(?,?)", (DEFAULT_ADMIN, generate_password_hash(DEFAULT_PASSWORD)))
        if con.execute("SELECT COUNT(*) FROM players").fetchone()[0] == 0:
            con.executemany("INSERT INTO players(name,position,number) VALUES(?,?,?)", [
                ("Team Captain","Defender",4),("Midfielder","Midfielder",8),("Forward","Forward",9)])
        if con.execute("SELECT COUNT(*) FROM matches").fetchone()[0] == 0:
            con.execute("INSERT INTO matches(opponent,competition,match_date,venue,status) VALUES(?,?,?,?,?)",
                        ("Opponent TBA","Nepal Football League","2026-12-20","Dharan Stadium","Upcoming"))

def admin_required(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("admin_id"):
            if request.path.startswith("/api/"): return jsonify(error="Please log in"), 401
            return redirect(url_for("admin_login"))
        return fn(*args, **kwargs)
    return wrapped

@app.get("/")
def home():
    with db() as con:
        data = {t: [dict(r) for r in con.execute(f"SELECT * FROM {t} ORDER BY id DESC").fetchall()] for t in ["players","matches","news","sponsors","gallery"]}
    return render_template("index.html", **data)

@app.get("/admin")
def admin_login():
    if session.get("admin_id"): return redirect(url_for("dashboard"))
    return render_template("admin.html", logged_in=False)

@app.post("/admin/login")
def login():
    username, password = request.form.get("username",""), request.form.get("password","")
    with db() as con:
        user = con.execute("SELECT * FROM admins WHERE username=?", (username,)).fetchone()
    if user and check_password_hash(user["password"], password):
        session["admin_id"] = user["id"]
        return redirect(url_for("dashboard"))
    return render_template("admin.html", logged_in=False, error="Invalid username or password"), 401

@app.get("/admin/dashboard")
@admin_required
def dashboard():
    with db() as con:
        data = {t: [dict(r) for r in con.execute(f"SELECT * FROM {t} ORDER BY id DESC").fetchall()] for t in ["players","matches","news","sponsors","gallery"]}
    return render_template("admin.html", logged_in=True, **data)

@app.post("/admin/logout")
def logout():
    session.clear()
    return redirect(url_for("admin_login"))

TABLE_FIELDS = {
 "players":["name","position","number","nationality","photo","bio"],
 "matches":["opponent","competition","match_date","venue","home_score","away_score","status"],
 "news":["title","excerpt","image"],
 "sponsors":["name","logo","website","tier"],
 "gallery":["image","caption"]
}
@app.post("/api/<table>")
@admin_required
def add_item(table):
    if table not in TABLE_FIELDS: return jsonify(error="Unknown section"), 404
    payload = request.get_json(silent=True) or request.form.to_dict()
    fields = TABLE_FIELDS[table]
    values = [payload.get(k, "") for k in fields]
    with db() as con:
        marks = ",".join("?" for _ in fields)
        cur = con.execute(f"INSERT INTO {table}({','.join(fields)}) VALUES({marks})", values)
        item = dict(con.execute(f"SELECT * FROM {table} WHERE id=?", (cur.lastrowid,)).fetchone())
    return jsonify(item), 201

@app.delete("/api/<table>/<int:item_id>")
@admin_required
def delete_item(table, item_id):
    if table not in TABLE_FIELDS: return jsonify(error="Unknown section"), 404
    with db() as con: con.execute(f"DELETE FROM {table} WHERE id=?", (item_id,))
    return jsonify(ok=True)

@app.get("/api/health")
def health(): return jsonify(status="ok", app="Dharan Bulls FC")

init_db()
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
