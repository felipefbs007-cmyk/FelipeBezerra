import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, collection, addDoc, query, where, 
  getDocs, updateDoc, doc, deleteDoc, onSnapshot, 
  Timestamp 
} from "firebase/firestore";

// --- CONFIGURAÇÃO FIREBASE ---
const firebaseConfig = {
  apiKey: "AIzaSyAYll9CKwQwyKlRxd4aRWycEYG_I",
  authDomain: "manucontrol-3f74b.firebaseapp.com",
  projectId: "manucontrol-3f74b",
  storageBucket: "manucontrol-3f74b.firebasestorage.app",
  messagingSenderId: "200481035069",
  appId: "1:200481035069:web:8188a935f368fc"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const MOTIVOS = ["Falha Mecânica", "Falha Elétrica", "Falta de Material", "Setup / Troca", "Ajuste Fino", "Outro"];
const CARGOS = ["Tecelão", "Ajudante", "Contramestre", "Tc Líder", "Supervisor"];
const TURMAS = {
  A: { label: 'Turma A', horario: '05:15 – 13:45' },
  B: { label: 'Turma B', horario: '13:45 – 22:05' },
  C: { label: 'Turma C', horario: '22:05 – 05:15' }
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [view, setView] = useState<"login" | "cadastro">("login");
  const [turma, setTurma] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const usuarioSalvo = localStorage.getItem("@ControlTear:user");
    if (usuarioSalvo) setUser(JSON.parse(usuarioSalvo));
    setCarregando(false);
  }, []);

  const fazerLogin = (dados: any, manter: boolean) => {
    setUser(dados);
    if (manter) localStorage.setItem("@ControlTear:user", JSON.stringify(dados));
  };

  const fazerSair = () => {
    setUser(null);
    setTurma(null);
    localStorage.removeItem("@ControlTear:user");
  };

  if (carregando) return <div style={containerCenter}>Carregando...</div>;
  if (!user) return view === "login" ? <TelaLogin onLogin={fazerLogin} setView={setView} /> : <TelaCadastro onLogin={fazerLogin} setView={setView} />;
  if (!turma) return <TelaSelecaoTurma onSelect={setTurma} onSair={fazerSair} />;

  return <TelaPrincipal user={user} turma={turma} onTrocarTurma={() => setTurma(null)} onSair={fazerSair} />;
}

// --- TELAS ACESSO ---
function TelaSelecaoTurma({ onSelect, onSair }: any) {
  return (
    <div style={containerCenter}>
      <h2 style={{color: "#3b82f6", marginBottom: "30px"}}>Selecione seu Turno</h2>
      {Object.entries(TURMAS).map(([key, info]: any) => (
        <div key={key} onClick={() => onSelect(key)} style={cardTurma}><h3>{info.label}</h3><small>{info.horario}</small></div>
      ))}
      <button onClick={onSair} style={btSair}>Sair da conta</button>
    </div>
  );
}

function TelaLogin({ onLogin, setView }: any) {
  const [nome, setNome] = useState(""); const [senha, setSenha] = useState(""); const [manter, setManter] = useState(true);
  const entrar = async () => {
    const q = query(collection(db, "usuarios"), where("nome", "==", nome), where("senha", "==", senha));
    const snap = await getDocs(q);
    if (!snap.empty) onLogin({ id: snap.docs[0].id, ...snap.docs[0].data() }, manter);
    else alert("Usuário/Senha incorretos!");
  };
  return (
    <div style={containerCenter}>
      <h1 style={{color: "#3b82f6", fontWeight: "800"}}>ControlTear</h1>
      <div style={cardForm}>
        <input style={inStyle} placeholder="Usuário" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <div style={{display:'flex', alignItems:'center', gap:'10px', marginBottom:'15px'}}>
          <input type="checkbox" checked={manter} onChange={e=>setManter(e.target.checked)} style={{width:'18px', height:'18px'}} />
          <span style={{fontSize:'14px', color:'#cbd5e1'}}>Manter conectado</span>
        </div>
        <button onClick={entrar} style={btVerde}>ENTRAR</button>
        <button onClick={() => alert("Digital disponível após login.")} style={{...btSair, width: '100%', marginTop: '10px', border: '1px solid #3b82f6', color: '#3b82f6'}}>DIGITAL 👆</button>
        <p onClick={() => setView("cadastro")} style={{color: "#3b82f6", cursor: "pointer", marginTop: '15px'}}>Criar conta</p>
      </div>
    </div>
  );
}

function TelaCadastro({ onLogin, setView }: any) {
  const [nome, setNome] = useState(""); const [senha, setSenha] = useState(""); const [cargo, setCargo] = useState(CARGOS[0]);
  const cadastrar = async () => {
    const docRef = await addDoc(collection(db, "usuarios"), { nome, senha, funcao: cargo, criadoEm: Timestamp.now() });
    onLogin({ id: docRef.id, nome, funcao: cargo }, true);
  };
  return (
    <div style={containerCenter}><div style={cardForm}><h2>Cadastro</h2><input style={inStyle} placeholder="Nome" onChange={e => setNome(e.target.value)} /><select style={inStyle} value={cargo} onChange={e => setCargo(e.target.value)}>{CARGOS.map(c => <option key={c} value={c}>{c}</option>)}</select><input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} /><button onClick={cadastrar} style={btVerde}>CADASTRAR</button><p onClick={() => setView("login")} style={{color: "#94a3b8", cursor: "pointer", marginTop: '10px'}}>Voltar</p></div></div>
  );
}

// --- TELA PRINCIPAL (DASHBOARD POWER BI + TUDO REATIVADO) ---
function TelaPrincipal({ user, turma, onTrocarTurma, onSair }: any) {
  const [aba, setAba] = useState<"lançar" | "historico" | "dash">("lançar");
  const [maquina, setMaquina] = useState("");
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [obs, setObs] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [horaInicioEdit, setHoraInicioEdit] = useState("");
  const [horaFimEdit, setHoraFimEdit] = useState("");

  const [paradas, setParadas] = useState<any[]>([]);
  const [dataFiltro, setDataFiltro] = useState(new Date().toISOString().split('T')[0]);

  const [filtroMaq, setFiltroMaq] = useState("");
  const [filtroMot, setFiltroMot] = useState("");

  const podeGeral = ["Contramestre", "Tc Líder", "Supervisor"].includes(user.funcao);

  useEffect(() => {
    const q = query(collection(db, "paradas"), where("data", "==", dataFiltro), where("turma", "==", turma));
    const unsub = onSnapshot(q, (snapshot) => {
      const dados = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setParadas(dados.sort((a: any, b: any) => b.inicio.seconds - a.inicio.seconds));
    });
    return () => unsub();
  }, [dataFiltro, turma]);

  const salvarParada = async () => {
    if (!maquina) return alert("Informe o Tear!");
    try {
      if (editId) {
        const updateObj: any = { numTear: maquina, motivo, observacao: obs, inicio: Timestamp.fromDate(new Date(horaInicioEdit)) };
        if (horaFimEdit) { updateObj.fim = Timestamp.fromDate(new Date(horaFimEdit)); updateObj.status = "finalizada"; }
        await updateDoc(doc(db, "paradas", editId), updateObj);
        setEditId(null);
      } else {
        await addDoc(collection(db, "paradas"), { numTear: maquina, motivo, observacao: obs, turma, data: dataFiltro, status: "aberta", operador: user.nome, inicio: Timestamp.now(), fim: null });
      }
      setMaquina(""); setObs(""); setAba("historico");
    } catch (e) { alert("Erro ao salvar."); }
  };

  const prepararEdicao = (p: any) => {
    setEditId(p.id); setMaquina(p.numTear); setMotivo(p.motivo); setObs(p.observacao || "");
    const dStr = (ts: any) => ts ? new Date(ts.toDate().getTime() - ts.toDate().getTimezoneOffset()*60000).toISOString().slice(0, 16) : "";
    setHoraInicioEdit(dStr(p.inicio)); setHoraFimEdit(dStr(p.fim));
    setAba("lançar");
  };

  const paradasFiltradas = paradas.filter(p => (filtroMaq === "" || p.numTear === filtroMaq) && (filtroMot === "" || p.motivo === filtroMot));
  const tempoTotal = paradasFiltradas.reduce((acc, p) => p.fim ? acc + (p.fim.seconds - p.inicio.seconds)/60 : acc, 0);

  return (
    <div style={mainBg}>
      <header style={headerStyle}>
        <div><h4 style={{margin:0, color: "#3b82f6"}}>{user.nome}</h4><small>Turma {turma} | {user.funcao}</small></div>
        <button onClick={onTrocarTurma} style={btSair}>TURNO</button>
      </header>

      <nav style={navStyle}>
        <button onClick={() => {setAba("lançar"); setEditId(null);}} style={{...tabStyle, opacity: aba === "lançar" ? 1 : 0.4}}>NOVA</button>
        <button onClick={() => setAba("historico")} style={{...tabStyle, opacity: aba === "historico" ? 1 : 0.4}}>LISTA</button>
        <button onClick={() => setAba("dash")} style={{...tabStyle, opacity: aba === "dash" ? 1 : 0.4}}>PAINEL</button>
      </nav>

      {aba === "lançar" && (
        <div style={cardForm}>
          <h3>{editId ? "⚙️ Editar" : "🚀 Lançar"}</h3>
          <label style={labelStyle}>TEAR</label><input style={inStyle} type="number" value={maquina} onChange={e => setMaquina(e.target.value)} />
          <label style={labelStyle}>MOTIVO</label><select style={inStyle} value={motivo} onChange={e => setMotivo(e.target.value)}>{MOTIVOS.map(m => <option key={m}>{m}</option>)}</select>
          {editId && <>
            <label style={labelStyle}>INÍCIO</label><input style={inStyle} type="datetime-local" value={horaInicioEdit} onChange={e => setHoraInicioEdit(e.target.value)} />
            <label style={labelStyle}>FIM</label><input style={inStyle} type="datetime-local" value={horaFimEdit} onChange={e => setHoraFimEdit(e.target.value)} />
          </>}
          <label style={labelStyle}>OBSERVAÇÃO</label><textarea style={{...inStyle, height: '60px'}} value={obs} onChange={e => setObs(e.target.value)} />
          <button onClick={salvarParada} style={btVerde}>{editId ? "SALVAR ALTERAÇÕES" : "REGISTRAR"}</button>
        </div>
      )}

      {aba === "historico" && (
        <div>
          <input type="date" style={inStyle} value={dataFiltro} onChange={e => setDataFiltro(e.target.value)} />
          {paradas.map(p => (
            <div key={p.id} style={{...cardStyle, borderLeft: `5px solid ${p.status === 'aberta' ? '#ef4444' : '#22c55e'}`}}>
              <div style={{display: 'flex', justifyContent: 'space-between'}}><strong>TEAR {p.numTear}</strong>
                {podeGeral && <div><span onClick={()=>prepararEdicao(p)}>✏️</span> <span onClick={async ()=>{if(confirm("Apagar?")) await deleteDoc(doc(db,"paradas",p.id))}}>🗑️</span></div>}
              </div>
              <div style={{fontSize:'14px', fontWeight:'bold'}}>{p.motivo}</div>
              {p.observacao && <small style={{fontStyle:'italic'}}>"{p.observacao}"</small>}
              <div style={{fontSize:'11px', opacity: 0.6}}>🛫{p.inicio.toDate().toLocaleTimeString()} {p.fim && `🏁${p.fim.toDate().toLocaleTimeString()}`}</div>
              {p.status === "aberta" && podeGeral && <button onClick={()=>updateDoc(doc(db,"paradas",p.id),{status:"finalizada",fim:Timestamp.now()})} style={btFinalizar}>FINALIZAR</button>}
            </div>
          ))}
        </div>
      )}

      {aba === "dash" && (
        <div>
          <div style={cardForm}>
            <div style={{display: 'flex', gap: '5px', marginBottom: '15px'}}>
              <select style={{...inStyle, marginBottom:0}} onChange={e=>setFiltroMaq(e.target.value)}><option value="">Teares</option>{Array.from(new Set(paradas.map(p=>p.numTear))).map(m=><option key={m} value={m}>Tear {m}</option>)}</select>
              <select style={{...inStyle, marginBottom:0}} onChange={e=>setFiltroMot(e.target.value)}><option value="">Motivos</option>{MOTIVOS.map(m=><option key={m} value={m}>{m}</option>)}</select>
            </div>
            <div style={{display: 'flex', gap: '10px', marginBottom: '15px'}}>
              <div style={statCard}><small>TOTAL</small><h2>{paradasFiltradas.length}</h2></div>
              <div style={statCard}><small>MINUTOS</small><h2>{tempoTotal.toFixed(0)}</h2></div>
            </div>
            <div style={{background: '#1e293b', padding: '15px', borderRadius: '15px'}}>
              <small style={{color: '#3b82f6'}}>TOP MÁQUINAS (Minutos)</small>
              {Array.from(new Set(paradasFiltradas.map(p=>p.numTear))).slice(0,3).map(m => {
                const tempo = paradasFiltradas.filter(p=>p.numTear===m).reduce((a,p)=>p.fim?(p.fim.seconds-p.inicio.seconds)/60+a:a,0);
                return (
                  <div key={m} style={{marginTop: '8px'}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px'}}><span>Tear {m}</span><span>{tempo.toFixed(0)} min</span></div>
                    <div style={{height:'4px', background:'#0f172a', borderRadius:'2px', marginTop:'4px'}}><div style={{width: `${Math.min(100, (tempo/tempoTotal)*100)}%`, height:'100%', background:'#3b82f6', borderRadius:'2px'}}></div></div>
                  </div>
                );
              })}
            </div>
            <button onClick={()=>{
              const win = window.open("","_blank");
              win?.document.write(`<html><body style="font-family:sans-serif"><h2>Relatorio Turma ${turma} (${dataFiltro})</h2><table border="1" style="width:100%;border-collapse:collapse"><tr><th>Tear</th><th>Motivo</th><th>Minutos</th></tr>${paradasFiltradas.map(p=>`<tr><td>${p.numTear}</td><td>${p.motivo}</td><td>${p.fim?((p.fim.seconds-p.inicio.seconds)/60).toFixed(0):'Aberto'}</td></tr>`).join('')}</table></body></html>`);
              win?.print();
            }} style={{...btVerde, marginTop: '15px', background: '#3b82f6'}}>GERAR PDF</button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- ESTILOS ---
const mainBg: any = { padding: "15px", background: "#0f172a", minHeight: "100vh", color: "#f8fafc", fontFamily: "sans-serif" };
const containerCenter: any = { padding: "60px 20px", textAlign: "center", background: "#0f172a", minHeight: "100vh" };
const cardForm: any = { background: "rgba(30, 41, 59, 0.7)", backdropFilter: "blur(10px)", borderRadius: "20px", padding: "20px", border: '1px solid rgba(255,255,255,0.05)' };
const cardTurma: any = { background: "rgba(59, 130, 246, 0.2)", border: "1px solid #3b82f6", padding: "20px", borderRadius: "15px", marginBottom: "15px", cursor: 'pointer' };
const cardStyle: any = { background: "rgba(30, 41, 59, 0.5)", padding: "15px", borderRadius: "12px", marginBottom: "10px" };
const statCard: any = { flex: 1, background: "rgba(30, 41, 59, 0.8)", padding: "15px", borderRadius: "15px", textAlign: 'center' };
const inStyle: any = { width: "100%", padding: "12px", marginBottom: "12px", borderRadius: "8px", background: "#1e293b", color: "#fff", border: "1px solid #334155", boxSizing: "border-box" };
const btVerde: any = { width: "100%", padding: "15px", background: "#22c55e", border: "none", color: "#fff", borderRadius: "10px", fontWeight: "bold" };
const btFinalizar: any = { width: "100%", padding: "8px", background: "#3b82f6", border: "none", color: "#fff", borderRadius: "5px", marginTop: "10px" };
const btSair: any = { background: "none", border: "1px solid #ef4444", color: "#ef4444", padding: "5px 12px", borderRadius: "8px", fontSize: "12px" };
const headerStyle: any = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" };
const navStyle: any = { display: "flex", justifyContent: "space-around", marginBottom: "20px" };
const tabStyle: any = { background: "none", border: "none", color: "#fff", fontWeight: "bold" };
const labelStyle: any = { fontSize: "10px", color: "#3b82f6", display: "block", marginBottom: "5px", fontWeight: 'bold' };
