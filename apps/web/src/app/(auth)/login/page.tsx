'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';

type DemoPortal = 'platform' | 'university' | 'college' | 'student' | 'provider' | 'evaluator';
const demoAccounts: Array<{portal:DemoPortal;label:string;email:string;password:string;institution:string;path:string;role:string}> = [
  {portal:'platform',label:'Platform Admin',email:'admin.demo@nclms.test',password:'Demo@12345',institution:'nclms-platform',path:'/demo/platform',role:'Platform management'},
  {portal:'university',label:'University',email:'university.demo@nclms.test',password:'Demo@12345',institution:'demo-university',path:'/demo/university',role:'University governance'},
  {portal:'college',label:'College',email:'college.demo@nclms.test',password:'Demo@12345',institution:'modern-college',path:'/demo/college',role:'College administration'},
  {portal:'student',label:'Student',email:'student.demo@nclms.test',password:'Demo@12345',institution:'modern-college',path:'/demo/student',role:'Student learning records'},
  {portal:'provider',label:'External Provider',email:'provider.demo@nclms.test',password:'Demo@12345',institution:'deepentra-provider',path:'/demo/provider',role:'Provider operations'},
  {portal:'evaluator',label:'Evaluator',email:'evaluator.demo@nclms.test',password:'Demo@12345',institution:'evaluator-scope',path:'/demo/evaluator',role:'Evidence and assessment'},
];

export default function LoginPage() {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [institutionSlug,setInstitutionSlug]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [selected,setSelected]=useState<DemoPortal|null>(null);

  function fillDemo(account:typeof demoAccounts[number]) {
    setEmail(account.email); setPassword(account.password); setInstitutionSlug(account.institution); setSelected(account.portal); setError('');
  }

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const demo = demoAccounts.find(account => account.email === email.trim().toLowerCase());
    if (demo) {
      if (demo.password !== password || demo.institution !== institutionSlug.trim().toLowerCase()) {
        setError('The selected demo credentials do not match. Choose the portal button again to refill them.');
        setBusy(false);
        return;
      }
      window.location.assign(demo.path);
      return;
    }
    try {
      const response=await fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,institutionSlug})});
      const result=await response.json() as {message?:string;context?:{portalScope:string;institutionSlug:string}};
      if(!response.ok||!result.context) throw new Error(result.message??'Sign-in failed.');
      const destinations:Record<string,string>={PLATFORM:'/platform',UNIVERSITY:`/university/${result.context.institutionSlug}`,COLLEGE:`/college/${result.context.institutionSlug}`,EXTERNAL_PROVIDER:`/provider/${result.context.institutionSlug}`,EVALUATOR:'/evaluator',STUDENT:`/student/${result.context.institutionSlug}`};
      window.location.assign(destinations[result.context.portalScope]??'/login');
    } catch(err) {setError(err instanceof Error?err.message:'Unable to sign in.');setBusy(false);}
  }

  return <main className="min-h-screen bg-[#F4F7F9] text-[#18364D]">
    <div className="mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-[0.9fr_1.1fr]">
      <section className="relative hidden overflow-hidden bg-[#142B3D] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <Link href="/" className="flex w-fit items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#1D7775] text-sm font-bold">NC</span><span><b className="block text-sm">NCLMS</b><small className="text-[10px] uppercase tracking-widest text-white/50">Academic credit ecosystem</small></span></Link>
        <div className="max-w-lg"><p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8CD1C8]">One connected academic system</p><h1 className="mt-6 text-5xl font-semibold leading-[1.08] tracking-[-0.045em]">Learning, evidence and credit. Connected.</h1><p className="mt-6 text-sm leading-7 text-white/65">A governed workspace for universities, colleges, students, approved learning providers and evaluators.</p></div>
        <div className="flex items-center gap-2 text-xs text-white/55"><ShieldCheck className="h-4 w-4 text-[#8CD1C8]"/> Access is verified against institutional membership.</div>
      </section>
      <section className="px-5 py-10 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[650px]">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-medium text-[#718292] hover:text-[#18364D]"><ArrowLeft className="h-4 w-4"/> Back to NCLMS</Link>
          <div className="mt-8"><p className="text-[11px] font-semibold uppercase tracking-[0.17em] text-[#137C78]">Secure access</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Sign in to NCLMS</h2><p className="mt-2 text-sm leading-6 text-[#718292]">Use your institutional account, or explore the sample workspaces below.</p></div>
          <form onSubmit={submit} className="mt-7 space-y-4 rounded-xl border border-[#E1E8ED] bg-white p-5">
            <div><label htmlFor="email" className="mb-1.5 block text-xs font-semibold">Email address</label><input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@institution.edu" className="h-11 w-full rounded-lg border border-[#DCE5EA] px-3 text-sm outline-none focus:border-[#137C78]"/></div>
            <div><label htmlFor="password" className="mb-1.5 block text-xs font-semibold">Password</label><div className="relative"><input id="password" type={showPassword?'text':'password'} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" className="h-11 w-full rounded-lg border border-[#DCE5EA] px-3 pr-11 text-sm outline-none focus:border-[#137C78]"/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label="Toggle password visibility" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500">{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></div>
            <div><label htmlFor="institution" className="mb-1.5 block text-xs font-semibold">Institution code</label><input id="institution" required value={institutionSlug} onChange={e=>setInstitutionSlug(e.target.value)} placeholder="Institution code" className="h-11 w-full rounded-lg border border-[#DCE5EA] px-3 text-sm outline-none focus:border-[#137C78]"/></div>
            {error?<p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>:null}
            <button disabled={busy} type="submit" className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#137C78] text-sm font-semibold text-white hover:bg-[#0F6966] disabled:opacity-60">{busy?'Verifying…':<>Sign in securely <ArrowRight size={16}/></>}</button>
          </form>
          <section className="mt-6">
            <div className="flex items-center gap-2"><Sparkles size={16} className="text-[#137C78]"/><h3 className="text-sm font-semibold">Explore demo portals</h3><span className="ml-auto rounded-full bg-[#FFF4D9] px-2.5 py-1 text-[10px] font-semibold text-[#805C12]">Sample data</span></div>
            <p className="mt-1 text-xs leading-5 text-[#718292]">Select a portal to auto-fill its sample credentials. Then open its demo workspace. No live account or database is required.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {demoAccounts.map(account=><div key={account.portal} className={`rounded-lg border bg-white p-3 transition ${selected===account.portal?'border-[#137C78] ring-1 ring-[#137C78]/20':'border-[#E1E8ED]'}`}>
                <div className="flex items-start justify-between gap-2"><div><p className="text-xs font-semibold">{account.label}</p><p className="mt-0.5 text-[10px] text-[#8795A1]">{account.role}</p></div><span className="rounded bg-[#F0F5F6] px-1.5 py-0.5 text-[9px] text-[#50706F]">DEMO</span></div>
                <button type="button" onClick={()=>fillDemo(account)} className="mt-3 w-full rounded-md border border-[#DCE5EA] px-3 py-2 text-[11px] font-semibold text-[#31536A] hover:border-[#137C78] hover:text-[#137C78]">Auto-fill credentials</button>
                <Link href={account.path} className="mt-2 flex w-full items-center justify-center gap-1 rounded-md bg-[#18364D] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#244B65]">Open demo portal <ArrowRight size={13}/></Link>
              </div>)}
            </div>
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#E8DDBA] bg-[#FFF9E9] p-3"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7424]"/><p className="text-[10px] leading-5 text-[#765A1B]">Demo credentials are illustrative only. Demo workspaces are read-only and do not authenticate against production services or change real institutional records.</p></div>
          </section>
          <p className="mt-6 text-center text-[10px] text-[#9AA6AF]">NCLMS · NEP Credit &amp; Learning Management System</p>
        </div>
      </section>
    </div>
  </main>;
}
