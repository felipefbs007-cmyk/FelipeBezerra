import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, collection, addDoc, query, where, 
  getDocs, updateDoc, doc, onSnapshot, orderBy, 
  Timestamp 
} from "firebase/firestore";

// --- CONFIGURAÇÃO DO SEU FIREBASE ---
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

// --- CONSTANTES ---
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

  if (!user) {
    return view === "login" ? 
      <TelaLogin onLogin={setUser} setView={setView} /> : 
      <TelaCadastro onLogin={setUser} setView={setView} />;
  }

  if (!turma) {
    return <TelaSelecaoTurma onSelect={setTurma} user={user} onSair={() => setUser(null)} />;
  }

  return <TelaPrincipal user={user} turma={turma} onTrocarTurma={() => setTurma(null)} onSair={() => setUser(null)} />;
}

// --- COMPONENTES DE TELA ---

function TelaSelecaoTurma({ onSelect, user, onSair }: any) {
  return (
    <div style={containerCenter}>
      <h2 style={{color: "#3b82f6", marginBottom: "30px"}}>Selecione seu Turno</h2>
      {Object.entries(TURMAS).map(([key, info]) => (
        <div key={key} onClick={() => onSelect(key)} style={cardTurma}>
          <h3 style={{margin: 0}}>{info.label}</h3>
          <small>{info.horario}</small>
        </div>
      ))}
      <button onClick={onSair} style={{background: "none", border: "none", color: "#ef4444", marginTop: "20px"}}>Sair da conta</button>
    </div>
  );
}

function TelaLogin({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");

  const entrar = async () => {
    const q = query(collection(db, "usuarios"), where("nome", "==", nome), where("senha", "==", senha));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      onLogin({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
    } else {
      alert("Usuário ou Senha incorretos!");
    }
  };

  return (
    <div style={containerCenter}>
      <h1 style={{color: "#3b82f6", fontWeight: "800", fontSize: "35px"}}>ControlTear</h1>
      <div style={cardForm}>
        <input style={inStyle} placeholder="Usuário" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <button onClick={entrar} style={btVerde}>ENTRAR</button>
        <p onClick={() => setView("cadastro")} style={{color: "#3b82f6", marginTop: "20px", cursor: "pointer"}}>Criar nova conta</p>
      </div>
    </div>
  );
}

function TelaCadastro({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [cargo, setCargo] = useState(CARGOS[0]);

  const cadastrar = async () => {
    if (!nome || !senha) return alert("Preencha tudo!");
    const docRef = await addDoc(collection(db, "usuarios"), {
      nome, senha, funcao: cargo, criadoEm: Timestamp.now()
    });
    onLogin({ id: docRef.id, nome, funcao: cargo });
  };

  return (
    <div style={containerCenter}>
      <div style={cardForm}>
        <h2 style={{color: "#fff"}}>Cadastro</h2>
        <input style={inStyle} placeholder="Nome completo" onChange={e => setNome(e.target.value)} />
        <select style={inStyle} value={cargo} onChange={e => setCargo(e.target.value)}>
          {CARGOS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <button onClick={cadastrar} style={btVerde}>CADASTRAR</button>
        <p onClick={() => setView("login")} style={{color: "#94a3b8", marginTop: "20px", cursor: "pointer"}}>Voltar</p>
      </div>
    </div>
  );
}

function TelaPrincipal({ user, turma, onTrocarTurma, onSair }: any) {
  const [aba, setAba] = useState<"lançar" | "historico" | "dash">("lançar");
  const [maquina, setMaquina] = useState("");
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [paradas, setParadas] = useState<any[]>([]);
  const [dataFiltro, setDataFiltro] = useState(new Date().toISOString().split('T')[0]);

  const podeFinalizar = ["Contramestre", "Tc Líder", "Supervisor"].includes(user.funcao);

  useEffect(() => {
    const q = query(
      collection(db, "paradas"), 
      where("data", "==", dataFiltro),
      where("turma", "==", turma),
      orderBy("inicio", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setParadas(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsubscribe();
  }, [dataFiltro, turma]);

  const lancarParada = async () => {
    if (!maquina) return alert("Informe o Tear!");
    await addDoc(collection(db, "paradas"), {
      numTear: maquina,
      motivo,
      turma,
      data: dataFiltro,
      status: "aberta",
      operador: user.nome,
      inicio: Timestamp.now(),
      fim: null
    });
    setMaquina("");
    setAba("historico");
  };

  const finalizar = async (id: string) => {
    await updateDoc(doc(db, "paradas", id), {
      status: "finalizada",
      fim: Timestamp.now(),
      finalizadoPor: user.nome
    });
  };

  const calcularTempoTotal = () => {
    let total = 0;
    paradas.forEach(p => {
      if (p.inicio && p.fim) {
        total += (p.fim.seconds - p.inicio.seconds) / 60;
      }
    });
    return Math.round(total);
  };

  return (
    <div style={mainBg}>
      <header style={headerStyle}>
        <div>
          <h4 style={{margin:0, color: "#3b82f6"}}>{user.nome}</h4>
          <small style={{color: "#22c55e"}}>{user.funcao} | Turma {turma}</small>
        </div>
        <button onClick={onTrocarTurma} style={btSair}>Trocar Turno</button>
      </header>

      <nav style={navStyle}>
        <button onClick={() => setAba("lançar")} style={{...tabStyle, opacity: aba === "lançar" ? 1 : 0.5}}>NOVA</button>
        <button onClick={() => setAba("historico")} style={{...tabStyle, opacity: aba === "historico" ? 1 : 0.5}}>LISTA</button>
        <button onClick={() => setAba("dash")} style={{...tabStyle, opacity: aba === "dash" ? 1 : 0.5}}>PAINEL</button>
      </nav>

      {aba === "lançar" && (
        <div style={cardForm}>
          <label style={labelStyle}>NÚMERO DO TEAR</label>
          <input style={inStyle} type="number" value={maquina} onChange={e => setMaquina(e.target.value)} placeholder="00" />
          <label style={labelStyle}>MOTIVO DA PARADA</label>
          <select style={inStyle} value={motivo} onChange={e => setMotivo(e.target.value)}>
            {MOTIVOS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <button onClick={lancarParada} style={btVermelho}>REGISTRAR PARADA</button>
        </div>
      )}

      {aba === "historico" && (
        <div>
          <input type="date" style={inStyle} value={dataFiltro} onChange={e => setDataFiltro(e.target.value)} />
          {paradas.map(p => (
            <div key={p.id} style={{...cardStyle, borderLeft: `5px solid ${p.status === 'aberta' ? '#ef4444' : '#22c55e'}`}}>
              <div style={{display: "flex", justifyContent: "space-between"}}>
                <strong>Tear {p.numTear}</strong>
                <span>{p.status}</span>
              </div>
              <div style={{fontSize: "13px", margin: "5px 0"}}>{p.motivo}</div>
              <small style={{color: "#64748b"}}>Início: {p.inicio.toDate().toLocaleTimeString()}</small>
              {p.status === "aberta" && podeFinalizar && (
                <button onClick={() => finalizar(p.id)} style={btFinalizar}>FINALIZAR</button>
              )}
            </div>
          ))}
        </div>
      )}

      {aba === "dash" && (
        <div style={cardForm}>
          <h3 style={{textAlign: "center", color: "#3b82f6"}}>{calcularTempoTotal()} min</h3>
          <p style={{textAlign: "center", fontSize: "12px"}}>Tempo Total de Paradas no Turno</p>
          <hr style={{opacity: 0.1, margin: "20px 0"}} />
          <div style={{display: "flex", justifyContent: "space-between"}}>
            <span>Total Paradas:</span>
            <strong>{paradas.length}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

// --- ESTILOS ---
const mainBg: any = { padding: "15px", background: "#0f172a", minHeight: "100vh", color: "#f8fafc", fontFamily: "sans-serif" };
const containerCenter: any = { padding: "40px 20px", textAlign: "center", background: "#0f172a", minHeight: "100vh" };
const cardForm: any = { background: "rgba(30, 41, 59, 0.7)", backdropFilter: "blur(10px)", borderRadius: "20px", padding: "20px", border: "1px solid rgba(255,255,255,0.1)" };
const cardTurma: any = { background: "rgba(59, 130, 246, 0.2)", border: "1px solid #3b82f6", padding: "20px", borderRadius: "15px", marginBottom: "15px", cursor: "pointer" };
const cardStyle: any = { background: "rgba(30, 41, 59, 0.5)", padding: "15px", borderRadius: "12px", marginBottom: "10px" };
const inStyle: any = { width: "100%", padding: "12px", marginBottom: "15px", borderRadius: "8px", background: "#1e293b", color: "#fff", border: "1px solid #334155", boxSizing: "border-box" };
const btVerde: any = { width: "100%", padding: "15px", background: "#22c55e", border: "none", color: "#fff", borderRadius: "10px", fontWeight: "bold" };
const btVermelho: any = { width: "100%", padding: "15px", background: "#ef4444", border: "none", color: "#fff", borderRadius: "10px", fontWeight: "bold" };
const btFinalizar: any = { width: "100%", padding: "8px", background: "#3b82f6", border: "none", color: "#fff", borderRadius: "5px", marginTop: "10px" };
const btSair: any = { background: "none", border: "1px solid #ef4444", color: "#ef4444", padding: "5px 10px", borderRadius: "5px", fontSize: "10px" };
const headerStyle: any = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" };
const navStyle: any = { display: "flex", justifyContent: "space-around", marginBottom: "20px" };
const tabStyle: any = { background: "none", border: "none", color: "#fff", fontWeight: "bold", fontSize: "12px" };
const labelStyle: any = { fontSize: "10px", color: "#3b82f6", display: "block", marginBottom: "5px", fontWeight: "bold" };
