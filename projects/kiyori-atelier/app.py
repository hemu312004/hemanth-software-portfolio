"""Kiyori Atelier: dependency-free local transactional booking API."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from datetime import datetime, timedelta, date
from zoneinfo import ZoneInfo
import hashlib, hmac, json, mimetypes, os, secrets, sqlite3, re
ROOT=Path(__file__).resolve().parent; PUBLIC=ROOT/'public'
EXPS={'tea':4800,'clay':6800,'indigo':5900}; TIMES=('10:00','13:00','15:30'); CAP=6
DB=Path(os.environ.get('KIYORI_DB',ROOT/'kiyori.sqlite3'))
PASSWORD=os.environ.get('KIYORI_STAFF_PASSWORD') or secrets.token_urlsafe(22)
RECORDS='reference,experience,date,slot,guests,name,total,status'
def db():
    c=sqlite3.connect(DB,timeout=10,isolation_level=None);c.row_factory=sqlite3.Row;c.execute('PRAGMA busy_timeout=10000');return c
def setup():
    with db() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.execute("""CREATE TABLE IF NOT EXISTS bookings(reference TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, response_key TEXT NOT NULL, request_id TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL, experience TEXT NOT NULL CHECK(experience IN ('tea','clay','indigo')), date TEXT NOT NULL, slot TEXT NOT NULL, guests INTEGER NOT NULL CHECK(guests BETWEEN 1 AND 6), name TEXT NOT NULL, total INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('confirmed','checked_in','canceled')))""")
        c.execute('CREATE INDEX IF NOT EXISTS slot_capacity ON bookings(experience,date,slot,status)')
def today():return datetime.now(ZoneInfo('Asia/Tokyo')).date()
def day_ok(s):
    try:return type(s) is str and date.fromisoformat(s).isoformat()==s and today()+timedelta(days=1)<=date.fromisoformat(s)<=today()+timedelta(days=90)
    except (ValueError,TypeError):return False
def hash_key(v):return hashlib.sha256(v.encode()).hexdigest()
def remaining(c,ex,d,slot):
    return CAP-c.execute("SELECT COALESCE(SUM(guests),0) FROM bookings WHERE experience=? AND date=? AND slot=? AND status!='canceled'",(ex,d,slot)).fetchone()[0]
class Fault(Exception):
    def __init__(self,status=400,code='error'):self.status=status;self.code=code
def create(data):
    ex=data.get('experience');d=data.get('date');slot=data.get('slot');n=data.get('guests');name=data.get('name');req=data.get('requestId')
    if not isinstance(ex,str) or ex not in EXPS or not day_ok(d) or slot not in TIMES or type(n) is not int or not 1<=n<=CAP or not isinstance(name,str) or not 1<=len(name.strip())<=60 or not isinstance(req,str) or not re.fullmatch('[0-9a-f]{32}',req):raise Fault()
    name=name.strip();fingerprint=hash_key(json.dumps([ex,d,slot,n,name],ensure_ascii=False))
    c=db()
    try:
        c.execute('BEGIN IMMEDIATE')
        previous=c.execute('SELECT * FROM bookings WHERE request_id=?',(req,)).fetchone()
        if previous:
            if not hmac.compare_digest(previous['fingerprint'],fingerprint):raise Fault(409)
            result={k:previous[k] for k in RECORDS.split(',')};result['key']=previous['response_key'];c.commit();return result
        if remaining(c,ex,d,slot)<n:raise Fault(409,'capacity')
        ref='KY-'+secrets.token_hex(6);key=secrets.token_urlsafe(24);total=n*EXPS[ex]
        c.execute("INSERT INTO bookings VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",(ref,hash_key(key),key,req,fingerprint,ex,d,slot,n,name,total,'confirmed'));c.commit()
        return dict(reference=ref,key=key,experience=ex,date=d,slot=slot,guests=n,name=name,total=total,status='confirmed')
    finally:c.close()
def cancel(data):
    ref=data.get('reference');key=data.get('key')
    if not isinstance(ref,str) or not isinstance(key,str) or len(ref)>22 or len(key)>80:raise Fault()
    c=db()
    try:
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT secret_hash,status FROM bookings WHERE reference=?',(ref,)).fetchone()
        if not row or not hmac.compare_digest(row['secret_hash'],hash_key(key)) or row['status']=='checked_in':raise Fault(404)
        c.execute("UPDATE bookings SET status='canceled' WHERE reference=?",(ref,));c.commit();return {'ok':True}
    finally:c.close()
def checkin(data):
    ref=data.get('reference')
    if not isinstance(ref,str) or len(ref)>22:raise Fault()
    with db() as c:
        if not c.execute("UPDATE bookings SET status='checked_in' WHERE reference=? AND status='confirmed'",(ref,)).rowcount:raise Fault(409)
        return {'ok':True}
class Handler(BaseHTTPRequestHandler):
    def send_bytes(self,status,body,mime):
        self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.send_header('X-Content-Type-Options','nosniff');self.send_header('Cache-Control','no-store');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");self.end_headers();self.wfile.write(body)
    def reply(self,status,data):self.send_bytes(status,json.dumps(data,ensure_ascii=False).encode(),'application/json; charset=utf-8')
    def staff(self):
        auth=self.headers.get('Authorization','')
        if not hmac.compare_digest(auth.encode(),('Bearer '+PASSWORD).encode()):raise Fault(401)
    def input(self):
        if self.headers.get_content_type()!='application/json':raise Fault(415)
        origin=self.headers.get('Origin')
        if origin and origin not in {f'http://{self.headers.get("Host","")}',f'https://{self.headers.get("Host","")}'}:raise Fault(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 1<=n<=16384:raise Fault(413)
            value=json.loads(self.rfile.read(n))
            if not isinstance(value,dict):raise Fault()
            return value
        except (ValueError,UnicodeDecodeError):raise Fault()
    def do_GET(self):
        try:
            u=urlparse(self.path);p=u.path
            if p=='/api/availability':
                q=parse_qs(u.query);ex=q.get('experience',[''])[0];d=q.get('date',[''])[0]
                if ex not in EXPS or not day_ok(d):raise Fault()
                with db() as c:self.reply(200,{'slots':[dict(slot=t,remaining=remaining(c,ex,d,t)) for t in TIMES]})
            elif p=='/api/staff':
                self.staff()
                with db() as c:self.reply(200,{'bookings':[dict(r) for r in c.execute(f'SELECT {RECORDS} FROM bookings ORDER BY date,slot,reference')]})
            elif p=='/mode.js':self.send_bytes(200,b'window.KIYORI_MODE="server";','application/javascript; charset=utf-8')
            elif p in ('/','/index.html','/style.css','/locales.js','/app.js') or re.fullmatch(r'/assets/(hero|tea|clay|indigo)\.webp',p):
                f=PUBLIC/('index.html' if p=='/' else p.lstrip('/'));self.send_bytes(200,f.read_bytes(),mimetypes.guess_type(f)[0] or 'application/octet-stream')
            else:raise Fault(404)
        except Fault as e:self.reply(e.status,{'error':e.code})
        except (OSError,sqlite3.Error):self.reply(500,{'error':'error'})
    def do_POST(self):
        try:
            if self.path=='/api/bookings':self.reply(201,create(self.input()))
            elif self.path=='/api/cancel':self.reply(200,cancel(self.input()))
            elif self.path=='/api/staff/checkin':self.staff();self.reply(200,checkin(self.input()))
            else:raise Fault(404)
        except Fault as e:self.reply(e.status,{'error':e.code})
        except (OSError,sqlite3.Error):self.reply(500,{'error':'error'})
if __name__=='__main__':
    setup();port=int(os.environ.get('PORT','8080'));print(f'Kiyori Atelier: http://127.0.0.1:{port}\nStaff password: {PASSWORD}',flush=True);ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
