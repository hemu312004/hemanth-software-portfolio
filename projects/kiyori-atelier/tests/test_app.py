import json, os, subprocess, sys, tempfile, time, unittest, urllib.request, urllib.error, socket
from pathlib import Path
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
ROOT=Path(__file__).resolve().parents[1]
class Integration(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.tmp=tempfile.TemporaryDirectory();s=socket.socket();s.bind(('127.0.0.1',0));cls.port=s.getsockname()[1];s.close();cls.base=f'http://127.0.0.1:{cls.port}';cls.path=Path(cls.tmp.name)/'test.sqlite3';cls.start()
 @classmethod
 def start(cls):
  env={**os.environ,'PORT':str(cls.port),'KIYORI_DB':str(cls.path),'KIYORI_STAFF_PASSWORD':'test-only-password'}
  cls.proc=subprocess.Popen([sys.executable,str(ROOT/'app.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  for _ in range(100):
   try:urllib.request.urlopen(cls.base,timeout=1);return
   except OSError:time.sleep(.05)
  raise RuntimeError('server unavailable')
 @classmethod
 def stop(cls):cls.proc.terminate();cls.proc.wait(timeout=5)
 @classmethod
 def tearDownClass(cls):cls.stop();cls.tmp.cleanup()
 def req(self,path,body=None,secret=None,headers=None):
  h={'Content-Type':'application/json',**(headers or {})}
  if secret:h['Authorization']='Bearer '+secret
  req=urllib.request.Request(self.base+path,data=json.dumps(body).encode() if body is not None else None,headers=h)
  try:
   with urllib.request.urlopen(req,timeout=10) as r:return r.status,json.loads(r.read())
  except urllib.error.HTTPError as e:return e.code,json.loads(e.read())
 def book(self,days=5,ex='tea',n=2,slot='10:00',**extra):
  return dict(experience=ex,date=(datetime.now(ZoneInfo('Asia/Tokyo')).date()+timedelta(days=days)).isoformat(),slot=slot,guests=n,name='Test visitor',requestId=uuid4().hex,**extra)
 def avail(self,b):return self.req('/api/availability?experience='+b['experience']+'&date='+b['date'])[1]['slots'][0]['remaining']
 def test_capacity_and_cancel(self):
  b=self.book(days=5,n=4);st,out=self.req('/api/bookings',b);self.assertEqual(st,201);self.assertEqual(out['total'],19200);self.assertEqual(self.avail(b),2);self.assertEqual(self.req('/api/bookings',self.book(days=5,n=3))[0],409)
  self.assertEqual(self.req('/api/cancel',dict(reference=out['reference'],key='wrong'))[0],404)
  self.assertEqual(self.req('/api/cancel',dict(reference=out['reference'],key=out['key']))[0],200);self.assertEqual(self.avail(b),6)
 def test_idempotency_and_pricing(self):
  b=self.book(days=6,n=2,ex='clay');b['total']=1;first=self.req('/api/bookings',b);again=self.req('/api/bookings',b);self.assertEqual(first,again);self.assertEqual(first[1]['total'],13600);b['guests']=4;self.assertEqual(self.req('/api/bookings',b)[0],409)
 def test_concurrent_capacity(self):
  jobs=[self.book(days=7,n=3,ex='indigo') for _ in range(6)]
  with ThreadPoolExecutor(max_workers=6) as pool:out=list(pool.map(lambda b:self.req('/api/bookings',b)[0],jobs))
  self.assertEqual(out.count(201),2);self.assertEqual(out.count(409),4);self.assertEqual(self.avail(jobs[0]),0)
 def test_staff_and_protected_data(self):
  b=self.book(days=8);_,o=self.req('/api/bookings',b);self.assertEqual(self.req('/api/staff')[0],401);self.assertEqual(self.req('/api/staff/checkin',dict(reference=o['reference']))[0],401)
  st,rows=self.req('/api/staff',secret='test-only-password');self.assertEqual(st,200);self.assertTrue(all('key' not in r and 'response_key' not in r for r in rows['bookings']));self.assertEqual(self.req('/api/staff/checkin',dict(reference=o['reference']),secret='test-only-password')[0],200);self.assertEqual(self.req('/api/cancel',dict(reference=o['reference'],key=o['key']))[0],404)
 def test_validation(self):
  for field,value in [('guests',True),('guests',0),('guests',7),('experience','other'),('date','2020-01-01'),('slot','02:00'),('name',' '),('requestId','bad')]:
   b=self.book(days=9);b[field]=value;self.assertEqual(self.req('/api/bookings',b)[0],400)
  self.assertEqual(self.req('/api/bookings',self.book(days=9),headers={'Origin':'https://unexpected.example'})[0],403)
 def test_persistence(self):
  b=self.book(days=10,ex='clay',n=5);st,o=self.req('/api/bookings',b);self.assertEqual(st,201);self.stop();self.start();self.assertEqual(self.avail(b),1);self.assertEqual(self.req('/api/bookings',b)[1]['reference'],o['reference'])
 def test_translations(self):
  raw=(ROOT/'public/locales.js').read_text().strip();data=json.loads(raw[len('window.LOCALES='):-1]);self.assertEqual(len(data),7);self.assertTrue(all(set(data['en'])==set(v) and all(v.values()) for v in data.values()));self.assertEqual(len(data['en']),78)
if __name__=='__main__':unittest.main()
