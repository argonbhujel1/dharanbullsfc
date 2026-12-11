# Dharan Bulls FC

A single-app football club website built with Flask, Jinja HTML templates, CSS and vanilla JavaScript.

## Run locally

```bash
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`. Admin: `/admin`. Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `SECRET_KEY` as environment variables before production use. Data is stored in SQLite (`dharan_bulls.db`).

Deploy with the included Render Blueprint (`render.yaml`).