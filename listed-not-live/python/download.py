"""Download every snapshot listed in config.py into raw/. Polite: one file at a time."""
import os, time, urllib.request
from config import CITIES, BASE

UA = "listed-not-live research script"

def main():
    os.makedirs("raw", exist_ok=True)
    for city, meta in CITIES.items():
        for snap in meta["snapshots"]:
            fn = f"raw/{city.lower()}_{snap}.csv.gz"
            if os.path.exists(fn) and os.path.getsize(fn) > 10_000:
                print("have", fn); continue
            url = BASE.format(path=meta["path"], date=snap)
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=180) as r:
                open(fn, "wb").write(r.read())
            print("got", fn, os.path.getsize(fn))
            time.sleep(1)

if __name__ == "__main__":
    main()

