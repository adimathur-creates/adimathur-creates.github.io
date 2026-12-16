import duckdb, sys, pathlib
con = duckdb.connect('data.duckdb')
for f in sorted(pathlib.Path('models').glob('*.sql')):
    con.execute(f.read_text())
    print("ran", f.name)
for v in ['snapshot_health','mart_cohort_summary','mart_factor_lift','mart_rule']:
    print("\n=== ", v)
    print(con.execute(f"select * from {v}").df().to_string(index=False))

