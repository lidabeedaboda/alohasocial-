import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, Award, BarChart3, Bell, ChevronDown, CircleHelp, Clock3, Home,
  LogOut, Menu, Moon, Plus, Search, Settings, Shield, ShieldAlert, Sparkles,
  UserPlus, Users, WifiOff, X, AlertTriangle, LoaderCircle, Trash2, Ban,
  CheckCircle2, Flame
} from "lucide-react";
import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, deleteUser,
  onAuthStateChanged
} from "firebase/auth";
import {
  collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc,
  addDoc, serverTimestamp, orderBy, limit, where, deleteDoc
} from "firebase/firestore";

const ROLES = ["Beta Tester","Trial Staff","Moderator","Administrator","Supervisor","Community Manager","Developer","Lead Manager"];
const SUBROLES = ["Acting Role","Staff Advisor","Training Officer","Management Officer"];
const emailFor = (username) => `${username.trim().toLowerCase()}@aloha-portal.invalid`;
const cleanUsername = (v) => v.trim().replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 20);
const initials = (s="A") => s.slice(0,2).toUpperCase();

function Loading({label="Loading Aloha Social"}) {
  return <div className="full-state"><div className="loader-mark"><span>🌺</span></div><div className="spinner"/><b>{label}</b><small>Getting everything ready for you</small></div>;
}
function Notice({type="info", children, onClose}) {
  return <div className={`notice ${type}`}>{children}{onClose && <button className="icon-btn" onClick={onClose}><X size={16}/></button>}</div>;
}

export default function App() {
  const [user,setUser] = useState(null);
  const [profile,setProfile] = useState(null);
  const [booting,setBooting] = useState(true);
  const [online,setOnline] = useState(navigator.onLine);
  const [system,setSystem] = useState({maintenance:false, maintenanceMessage:"Aloha Social is undergoing scheduled maintenance."});
  const [authMode,setAuthMode] = useState("login");
  const [username,setUsername] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [page,setPage] = useState("home");
  const [mobileNav,setMobileNav] = useState(false);
  const [toast,setToast] = useState("");
  const [staff,setStaff] = useState([]);
  const [awards,setAwards] = useState([]);
  const [minutes,setMinutes] = useState([]);
  const [search,setSearch] = useState("");
  const [target,setTarget] = useState("");
  const [awardText,setAwardText] = useState("");
  const [strikeReason,setStrikeReason] = useState("");
  const [selectedRole,setSelectedRole] = useState(ROLES[0]);
  const [selectedSub,setSelectedSub] = useState("Staff");
  const [robloxId,setRobloxId] = useState("");
  const [suspendReason,setSuspendReason] = useState("");
  const [suspendUser,setSuspendUser] = useState("");

  useEffect(() => {
    const onlineOn=()=>setOnline(true), onlineOff=()=>setOnline(false);
    window.addEventListener("online",onlineOn); window.addEventListener("offline",onlineOff);
    return ()=>{window.removeEventListener("online",onlineOn);window.removeEventListener("offline",onlineOff);};
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u);
    if (!u) { setProfile(null); setBooting(false); return; }
    try {
      let snap;
      for (let attempt=0; attempt<8; attempt++) {
        snap=await getDoc(doc(db,"users",u.uid));
        if (snap.exists()) break;
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      if (snap?.exists()) setProfile({uid:u.uid,...snap.data()});
      else { await signOut(auth); setError("Your staff profile could not be found. Please contact management."); }
    } catch(e) { setError("Could not load your profile. Check your Firebase setup."); }
    setBooting(false);
  }), []);

  useEffect(() => {
    const unsub=onSnapshot(doc(db,"system","config"), s => {
      if(s.exists()) setSystem({...system,...s.data()});
    }, ()=>{});
    return unsub;
  }, []);

  useEffect(() => {
    if(!user || !profile) return;
    const u1=onSnapshot(doc(db,"users",user.uid),s=>{if(s.exists())setProfile({uid:user.uid,...s.data()});});
    const u2=onSnapshot(query(collection(db,"users"),orderBy("username")),s=>setStaff(s.docs.map(d=>({uid:d.id,...d.data()}))));
    const u3=onSnapshot(query(collection(db,"awards"),where("userId","==",user.uid),orderBy("createdAt","desc")),s=>setAwards(s.docs.map(d=>({id:d.id,...d.data()}))));
    const u4=onSnapshot(query(collection(db,"robloxMinutes"),orderBy("minutes","desc"),limit(100)),s=>setMinutes(s.docs.map(d=>({id:d.id,...d.data()}))));
    return ()=>{u1();u2();u3();u4();};
  }, [user?.uid,profile?.uid]);

  const isManager = profile?.subRole === "Management Officer";
  const nav = [
    ["home","🏠","Front Page"],["tracking","✨","Tracking"],["stats","🔥","My Stats"],["moderation","🚨","Moderation"],
    ...(isManager?[["management","🛡️","Management"]]:[])
  ];
  const filteredStaff=useMemo(()=>staff.filter(s=>(s.username||"").toLowerCase().includes(search.toLowerCase())),[staff,search]);

  async function submitAuth(e) {
    e.preventDefault(); setError("");
    const name=cleanUsername(username);
    if(name.length<3) return setError("Username must be at least 3 characters.");
    if(password.length<8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      if(authMode==="signup") {
        const cred=await createUserWithEmailAndPassword(auth,emailFor(name),password);
        try {
          const usernameRef=doc(db,"usernames",name.toLowerCase());
          await setDoc(usernameRef,{claimed:true,uid:cred.user.uid,createdAt:serverTimestamp()});
          const data={username:name,role:"Beta Tester",subRole:"Staff",status:"active",robloxUserId:"",createdAt:serverTimestamp()};
          await setDoc(doc(db,"users",cred.user.uid),data);
          setProfile({uid:cred.user.uid,...data});
        } catch(err) {
          await deleteUser(cred.user).catch(()=>{});
          throw err;
        }
      } else {
        await signInWithEmailAndPassword(auth,emailFor(name),password);
      }
    } catch(err) {
      const messages={
        "auth/email-already-in-use":"That username is already registered.",
        "auth/invalid-credential":"Incorrect username or password.",
        "auth/user-not-found":"Incorrect username or password.",
        "auth/wrong-password":"Incorrect username or password.",
        "auth/weak-password":"Use a password with at least 8 characters.",
        "auth/operation-not-allowed":"Enable Email/Password sign-in in Firebase Authentication.",
        "auth/invalid-email":"That username is not valid."
      };
      setError(messages[err.code]||err.message||"Could not sign you in.");
    } finally { setBusy(false); }
  }

  async function managerAction(fn) {
    if(!isManager) return;
    try { await fn(); setToast("Changes saved"); setTimeout(()=>setToast(""),2600); }
    catch(e) { setError(e.message||"That action could not be completed."); }
  }
  const findTarget=()=>staff.find(s=>(s.username||"").toLowerCase()===target.trim().toLowerCase());
  async function changeRole() {
    const p=findTarget(); if(!p) throw new Error("No staff account found with that username.");
    await updateDoc(doc(db,"users",p.uid),{role:selectedRole,subRole:selectedSub});
  }
  async function giveAward() {
    const p=findTarget(); if(!p) throw new Error("No staff account found with that username.");
    if(!awardText.trim()) throw new Error("Enter an award name or description.");
    await addDoc(collection(db,"awards"),{userId:p.uid,username:p.username,title:awardText.trim(),givenBy:profile.username,createdAt:serverTimestamp()});
    setAwardText("");
  }
  async function giveStrike() {
    const p=findTarget(); if(!p) throw new Error("No staff account found with that username.");
    if(!strikeReason.trim()) throw new Error("Enter a reason for the strike.");
    await addDoc(collection(db,"strikes"),{userId:p.uid,username:p.username,reason:strikeReason.trim(),givenBy:profile.username,createdAt:serverTimestamp()});
    setStrikeReason("");
  }
  async function setSuspension(status) {
    const p=staff.find(s=>s.uid===suspendUser); if(!p) throw new Error("Select a staff account.");
    await updateDoc(doc(db,"users",p.uid),{status, suspensionReason:status==="suspended"?suspendReason:""});
    setSuspendReason("");
  }
  async function saveRobloxId() {
    const p=findTarget(); if(!p) throw new Error("No staff account found with that username.");
    if(!/^\d{5,20}$/.test(robloxId.trim())) throw new Error("Enter a valid numeric Roblox user ID.");
    await updateDoc(doc(db,"users",p.uid),{robloxUserId:robloxId.trim()});
    setRobloxId("");
  }
  async function doLogout(){await signOut(auth);setPage("home");}

  if(booting) return <Loading/>;
  if(!online) return <div className="full-state"><div className="state-icon"><WifiOff size={30}/></div><h1>No internet connection</h1><p>Aloha Social needs an internet connection to load your staff dashboard.</p><button className="primary" onClick={()=>location.reload()}>Try again</button></div>;
  if(system.maintenance) return <div className="full-state"><div className="state-icon"><Settings size={30}/></div><h1>We'll be right back</h1><p>{system.maintenanceMessage}</p><span className="muted">Aloha Social maintenance mode</span></div>;
  if(!user || !profile) return <div className="auth-shell">
    <div className="auth-art"><div className="brand"><span className="brand-flower">🌺</span><span>Aloha Social</span></div><div className="art-copy"><span className="eyebrow">STAFF MANAGEMENT PORTAL</span><h1>Your community<br/>starts with <em>you.</em></h1><p>One place for your team, your progress and everything Aloha.</p></div><div className="art-bottom">Aloha Social <span>•</span> Novix Development</div></div>
    <div className="auth-panel"><div className="auth-card"><div className="mobile-brand">🌺 Aloha Social</div><span className="eyebrow">WELCOME {authMode==="login"?"BACK":"ABOARD"}</span><h2>{authMode==="login"?"Sign in to your account":"Create your account"}</h2><p className="muted">Use your staff username and password to continue.</p>
      {error&&<Notice type="error">{error}</Notice>}
      <form onSubmit={submitAuth} className="auth-form"><label>Username</label><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Your username" autoComplete="username" required/><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={authMode==="login"?"current-password":"new-password"} required/><button className="primary wide" disabled={busy}>{busy?<><LoaderCircle className="spin" size={17}/> Please wait</>:authMode==="login"?"Sign in":"Create account"}</button></form>
      <p className="switch-auth">{authMode==="login"?"New staff member?":"Already have an account?"} <button onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setError("");}}>{authMode==="login"?"Create account":"Sign in"}</button></p>
      <div className="secure-note"><Shield size={14}/> Your account is protected by Firebase Authentication</div>
    </div></div>
  </div>;

  if(profile.status==="suspended") return <div className="full-state"><div className="state-icon warning"><Ban size={30}/></div><h1>Account suspended</h1><p>Your access to Aloha Social has been temporarily suspended.</p>{profile.suspensionReason&&<div className="reason-card"><b>Reason</b><span>{profile.suspensionReason}</span></div>}<button className="secondary" onClick={doLogout}>Sign out</button></div>;
  if(profile.status==="removed") return <div className="full-state"><div className="state-icon warning"><ShieldAlert size={30}/></div><h1>Account access removed</h1><p>This staff account is no longer active. Please contact management if you believe this is a mistake.</p><button className="secondary" onClick={doLogout}>Sign out</button></div>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"open":""}`}><div className="side-brand"><span>🌺</span><b>Aloha Social</b><button className="icon-btn mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="workspace"><div className="workspace-avatar">A</div><div><b>Aloha Team</b><small>Staff workspace</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div><nav>{nav.map(([id,emoji,label])=><button key={id} className={`nav-item ${page===id?"active":""}`} onClick={()=>{setPage(id);setMobileNav(false);}}><span>{emoji}</span>{label}{id==="management"&&<span className="nav-lock"><Shield size={13}/></span>}</button>)}</nav>
      <div className="side-spacer"/><div className="sidebar-bottom"><div className="help-link"><CircleHelp size={17}/> Help & support</div><div className="mini-profile"><div className="avatar">{initials(profile.username)}</div><div className="mini-user"><b>{profile.username}</b><small>{profile.role}</small></div><button className="icon-btn" onClick={doLogout} title="Sign out"><LogOut size={17}/></button></div></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area"><header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="breadcrumb">Aloha Social <span>/</span> <b>{nav.find(n=>n[0]===page)?.[2]||"Front Page"}</b></div><div className="top-actions"><span className="online-pill"><i/> All systems operational</span><button className="icon-btn"><Bell size={18}/></button><div className="avatar small">{initials(profile.username)}</div></div></header>
      <div className="page-content">
        {page==="home"&&<><div className="welcome-row"><div><span className="eyebrow">YOUR STAFF WORKSPACE</span><h1>🌺 Aloha {profile.username}</h1><p className="muted">{profile.role} | {profile.subRole||"Staff"}. Welcome back to your dashboard.</p></div><div className="date-chip"><Sparkles size={15}/> Aloha Social</div></div>
          <div className="hero-card"><div><span className="hero-tag">ALOHA SOCIAL • STAFF PORTAL</span><h2>Making our community<br/>a better place.</h2><p>Your work matters. Keep track of your progress and stay connected with the team.</p><button className="hero-button" onClick={()=>setPage("stats")}>View my stats <span>→</span></button></div><div className="hero-orb">🌺</div></div>
          <div className="section-heading"><div><h2>Your overview</h2><p>A quick look at your staff activity.</p></div></div>
          <div className="stats-grid"><Stat icon={<Award/>} label="Awards received" value={awards.length} tone="purple"/><Stat icon={<Flame/>} label="Staff role" value={profile.role} tone="orange"/><Stat icon={<Clock3/>} label="Roblox minutes" value={minutes.find(m=>m.robloxUserId===profile.robloxUserId)?.minutes||0} tone="blue"/></div>
          <div className="bottom-grid"><div className="panel"><div className="panel-head"><div><h3>Recent awards</h3><p>Your latest recognitions</p></div><button className="text-button" onClick={()=>setPage("stats")}>View all</button></div>{awards.slice(0,3).length?awards.slice(0,3).map(a=><div className="award-row" key={a.id}><div className="award-icon"><Award size={18}/></div><div><b>{a.title}</b><small>Given by {a.givenBy||"Management"}</small></div></div>):<Empty text="Your awards will appear here."/>}</div><div className="panel announcement"><div className="announcement-icon"><Sparkles/></div><h3>Stay in the loop</h3><p>Keep an eye on team updates and check your stats regularly.</p><button className="text-button" onClick={()=>setPage("moderation")}>Moderation status →</button></div></div>
        </>}
        {page==="tracking"&&<><PageTitle eyebrow="TEAM ACTIVITY" title="Tracking" subtitle="Roblox session activity and staff playtime."/><div className="panel"><div className="panel-head"><div><h3>Roblox minute tracking</h3><p>Minutes recorded by the Aloha Social Roblox server script.</p></div><span className="status-tag"><i/> Live updates</span></div>{minutes.length?<div className="table-wrap"><table><thead><tr><th>STAFF MEMBER</th><th>ROBLOX USER ID</th><th>TOTAL MINUTES</th></tr></thead><tbody>{minutes.map(m=><tr key={m.id}><td><div className="table-user"><div className="avatar tiny">{initials(m.username||"R")}</div><b>{m.username||"Roblox player"}</b></div></td><td>{m.robloxUserId}</td><td><b>{Number(m.minutes||0).toLocaleString()}</b> min</td></tr>)}</tbody></table></div>:<Empty text="No Roblox playtime has been recorded yet. Ask a developer to install the server tracking script."/>}</div><div className="hint-box"><Activity size={18}/><div><b>How tracking works</b><p>A Roblox server script sends verified session minutes to your Firebase Cloud Function. See the <code>roblox</code> folder in the project for setup.</p></div></div></>}
        {page==="stats"&&<><PageTitle eyebrow="YOUR PROGRESS" title="My Stats" subtitle="Your awards and staff activity in one place."/><div className="stats-grid"><Stat icon={<Award/>} label="Awards" value={awards.length} tone="purple"/><Stat icon={<Shield/>} label="Current role" value={profile.role} tone="blue"/><Stat icon={<Clock3/>} label="Roblox minutes" value={minutes.find(m=>m.robloxUserId===profile.robloxUserId)?.minutes||0} tone="orange"/></div><div className="panel section-panel"><div className="panel-head"><div><h3>My awards</h3><p>Recognition you've received from management.</p></div></div>{awards.length?awards.map(a=><div className="award-row" key={a.id}><div className="award-icon"><Award size={18}/></div><div><b>{a.title}</b><small>Given by {a.givenBy||"Management"}</small></div><span className="award-date">{a.createdAt?.toDate?.().toLocaleDateString?.()||"Recently"}</span></div>):<Empty text="You haven't received any awards yet."/>}</div></>}
        {page==="moderation"&&<div className="offline-panel"><div className="offline-symbol"><ShieldAlert size={34}/></div><h1>🚨 Moderation Offline - Developers aware. 🚨</h1><p>The moderation service is currently unavailable. Our developers are aware of this issue.</p><span className="status-tag muted-tag">Service offline</span></div>}
        {page==="management"&&isManager&&<><PageTitle eyebrow="RESTRICTED AREA" title="Management" subtitle="Manage staff accounts, roles and recognition."/><div className="management-grid"><div className="panel"><div className="panel-head"><div><h3><Users size={17}/> Staff directory</h3><p>Find and manage existing accounts.</p></div><span className="count-pill">{staff.length} accounts</span></div><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search usernames..."/></div><div className="staff-list">{filteredStaff.map(s=><div className="staff-row" key={s.uid}><div className="avatar">{initials(s.username)}</div><div className="staff-info"><b>{s.username}</b><small>{s.role} | {s.subRole||"Staff"}</small></div><span className={`user-status ${s.status==="active"?"":"inactive"}`}>{s.status||"active"}</span></div>)}</div></div>
          <div className="management-stack"><div className="panel"><div className="panel-head"><div><h3><UserPlus size={17}/> Update staff role</h3><p>Assign a role and sub role to a username.</p></div></div><label>Username</label><input className="field" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Staff username"/><div className="field-pair"><div><label>Group role</label><select className="field" value={selectedRole} onChange={e=>setSelectedRole(e.target.value)}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></div><div><label>Sub role</label><select className="field" value={selectedSub} onChange={e=>setSelectedSub(e.target.value)}><option>Staff</option>{SUBROLES.map(r=><option key={r}>{r}</option>)}</select></div></div><button className="primary" onClick={()=>managerAction(changeRole)}>Save role</button></div>
          <div className="panel"><div className="panel-head"><div><h3><Award size={17}/> Give an award</h3><p>Add recognition to a staff member's stats.</p></div></div><label>Username</label><input className="field" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Staff username"/><label>Award</label><input className="field" value={awardText} onChange={e=>setAwardText(e.target.value)} placeholder="e.g. Outstanding Contribution"/><button className="primary" onClick={()=>managerAction(giveAward)}>Give award</button></div>
          <div className="panel"><div className="panel-head"><div><h3><AlertTriangle size={17}/> Issue a strike</h3><p>Record a staff conduct strike.</p></div></div><label>Username</label><input className="field" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Staff username"/><label>Reason</label><input className="field" value={strikeReason} onChange={e=>setStrikeReason(e.target.value)} placeholder="Reason for strike"/><button className="secondary danger-button" onClick={()=>managerAction(giveStrike)}>Issue strike</button></div>
          <div className="panel"><div className="panel-head"><div><h3><Ban size={17}/> Account access</h3><p>Suspend or restore an account.</p></div></div><label>Staff account</label><select className="field" value={suspendUser} onChange={e=>setSuspendUser(e.target.value)}><option value="">Select a staff member</option>{staff.map(s=><option key={s.uid} value={s.uid}>{s.username}</option>)}</select><label>Suspension reason</label><input className="field" value={suspendReason} onChange={e=>setSuspendReason(e.target.value)} placeholder="Reason (if suspending)"/><div className="button-row"><button className="secondary danger-button" onClick={()=>managerAction(()=>setSuspension("suspended"))}>Suspend</button><button className="secondary" onClick={()=>managerAction(()=>setSuspension("active"))}>Restore access</button></div></div>
          <div className="panel"><div className="panel-head"><div><h3><Activity size={17}/> Link Roblox account</h3><p>Connect a staff profile to Roblox playtime.</p></div></div><label>Staff username</label><input className="field" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Staff username"/><label>Roblox user ID</label><input className="field" value={robloxId} onChange={e=>setRobloxId(e.target.value)} placeholder="Numeric Roblox user ID"/><button className="primary" onClick={()=>managerAction(saveRobloxId)}>Save Roblox ID</button></div>
          </div></div><div className="hint-box"><Shield size={18}/><div><b>Management permissions</b><p>This panel is only shown to accounts with the <b>Management Officer</b> sub role. Firestore rules also enforce this permission.</p></div></div></>}
      </div><footer className="footer">© {new Date().getFullYear()} Aloha Social <span>•</span> Novix Development <span className="footer-right">Staff Portal</span></footer>
    </main>{toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}{error&&user&&<div className="toast error-toast" onClick={()=>setError("")}>{error}<X size={15}/></div>}
  </div>;
}

function Stat({icon,label,value,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><small>{label}</small><strong>{value}</strong></div></div>}
function Empty({text}){return <div className="empty-state"><div className="empty-icon"><Sparkles size={19}/></div><p>{text}</p></div>}
function PageTitle({eyebrow,title,subtitle}){return <div className="page-title"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div>}
