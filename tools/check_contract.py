"""Falla si Django invade public o si los repositorios discrepan en su contrato."""
import json,os,sys,hashlib
from pathlib import Path
import psycopg
system=Path(__file__).resolve().parents[1]
pg=Path(sys.argv[1])
schema=(system/'src/schema.json').read_bytes()
assert schema==(pg/'src/schema.json').read_bytes(), 'Contratos de sistema/PostgreSQL diferentes'
assert schema==(pg/'modelo/schema.json').read_bytes(), 'Modelo y adaptador PostgreSQL diferentes'
if len(sys.argv)>2:
    firebase=Path(sys.argv[2])
    assert schema==(firebase/'src/schema.json').read_bytes(), 'Contrato Firebase diferente'
    assert schema==(firebase/'modelo/schema.json').read_bytes(), 'Modelo Firebase diferente'
    for name in ['src/ids.mjs','src/service.mjs','src/server.mjs']:
        assert (system/name).read_bytes()==(pg/name).read_bytes()==(firebase/name).read_bytes(), ('Dominio compartido diferente',name)
data=json.loads(schema)
assert len(data['tables'])==58
assert sum(bool(c['ref']) for t in data['tables'] for c in t['columns'])==90
with psycopg.connect(os.environ['DATABASE_URL']) as db:
    for table in data['tables']:
        cols={r[0] for r in db.execute('SELECT column_name FROM information_schema.columns WHERE table_schema=%s AND table_name=%s',('public',table['name']))}
        assert cols=={c['name'] for c in table['columns']}, (table['name'],cols)
    assert db.execute("SELECT to_regclass('sigd_control.django_migrations')").fetchone()[0]
    assert not db.execute("SELECT to_regclass('public.django_migrations')").fetchone()[0]
    actual=set(db.execute("""SELECT tc.table_name,kcu.column_name,ccu.table_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name=kcu.constraint_name AND tc.constraint_schema=kcu.constraint_schema
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name=tc.constraint_name AND ccu.constraint_schema=tc.constraint_schema
        WHERE tc.constraint_type='FOREIGN KEY' AND tc.table_schema='public'""").fetchall())
    expected={(t['name'],c['name'],c['ref']) for t in data['tables'] for c in t['columns'] if c['ref']}
    assert actual==expected, ('FK discrepantes',actual^expected)
    assert 'employee_number' in {r[0] for r in db.execute("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='users'")}
print('58 tablas, 90 FK físicas verificadas; contrato idéntico; migraciones Django aisladas de public.')
print('SHA256',hashlib.sha256(schema).hexdigest())
