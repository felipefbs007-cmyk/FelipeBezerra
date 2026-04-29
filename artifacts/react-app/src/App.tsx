import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, collection, addDoc, query, where, 
  getDocs, updateDoc, doc, onSnapshot, orderBy, 
  Timestamp 
} from "firebase/firestore";

// --- CONFIGURAÇÃO DO SEU FIREBASE (Extraído do seu print) ---
const firebaseConfig = {
  apiKey: "AIzaSyAYll9CKwQwyKlRxd4aRWycEYG_I",
  authDomain: "manucontrol-3f74b.firebaseapp.com",
  projectId: "manucontrol-3f74b",
  storageBucket: "manucontrol-3f74b.firebasestorage.app",
  messagingSenderId: "200481035069",
  appId: "1:200481035069:web:8188a935f368fc"
};

// Inicializa Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const MOTIVOS = ["Falha Mecânica", "Falha Elétrica", "Falta de Material", "Setup / Troca", "Ajuste Fino", "Outro"];
const CARGOS = ["Tecelão", "Ajudante", "Contramestre", "Tc Líder", "Supervisor"];
const CODIGO_AUTORIZACAO = "2931";

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [view, setView] = useState<"login" | "cadastro">("login");

  if (!user) {
    return view === "login" ? 
      <TelaLogin onLogin={setUser} setView={setView} /> : 
      <TelaCadastro onLogin={setUser} setView={setView} />;
  }

  return <TelaPrincipal user={user} onSair={() => setUser(null)} />;
}

// --- TELA DE LOGIN ---
function TelaLogin({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");

  const entrar = async () => {
    try {
      const q = query(collection(db, "operadores"), where("nome", "==", nome), where("senha", "==", senha));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        onLogin({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      } else {
        alert("Usuário ou Senha incorretos!");
      }
    } catch (e) { alert("Erro ao conectar ao Firebase!"); }
  };

  return (
    <div style={containerCenter}>
      <h1 style={{color: "#3b82f6", fontSize: "32px", fontWeight: "800"}}>ManuControl</h1>
      <p style={{color: "#94a3b8", marginBottom: "30px"}}>Firebase Real-time Edition</p>
      <div style={cardForm}>
        <input style={inStyle} placeholder="Usuário" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <button onClick={entrar} style={btVerde}>ENTRAR</button>
        <p onClick={() => setView("cadastro")} style={{color: "#3b82f6", marginTop: "20px", cursor: "pointer", fontWeight: "bold", fontSize: "14px"}}>Cadastrar Nova Empresa</p>
      </div>
    </div>
  );
}

// --- TELA DE CADASTRO ---
function TelaCadastro({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [cargo, setCargo] = useState(CARGOS[0]);
  const [codigo, setCodigo] = useState("");

  const cadastrar = async () => {
    if (!nome || !senha || !empresa || codigo !== CODIGO_AUTORIZACAO) return alert("Verifique os dados!");
    try {
      const docRef = await addDoc(collection(db, "operadores"), {
        nome, senha, empresa_id: empresa, funcao: cargo, criado_em: Timestamp.now()
      });
      onLogin({ id: docRef.id, nome, empresa_id: empresa, funcao: cargo });
    } catch (e) { alert("Erro ao criar conta!"); }
  };

  return (
    <div style={containerCenter}>
      <div style={cardForm}>
        <h2 style={{color: "#fff", marginBottom: "20px"}}>Novo Registro</h2>
        <input style={inStyle} placeholder="Nome Completo" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} placeholder="Nome da Empresa" onChange={e => setEmpresa(e.target.value)} />
        <select style={inStyle} value={cargo} onChange={e => setCargo(e.target.value)}>
          {CARGOS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <input style={inStyle} placeholder="Código 2931" onChange={e => setCodigo(e.target.value)} />
        <button onClick={cadastrar} style={btVerde}>CRIAR CONTA</button>
        <p onClick={() => setView("login")} style={{color: "#94a3b8", marginTop: "15px", cursor: "pointer"}}>Voltar</p>
      </div>
    </div>
  );
}

// --- TELA PRINCIPAL ---
function TelaPrincipal({ user, onSair }: any) {
  const [aba, setAba] = useState<"lançar" | "relatorio" | "dashboard">("lançar");
  const [maquina, setMaquina] = useState("");
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [obs, setObs] = useState("");
  const [paradas, setParadas] = useState<any[]>([]);

  const [dataDe, setDataDe] = useState("");
  const [dataAte, setDataAte] = useState("");

  const temPoder = ["Contramestre", "Tc Líder", "Supervisor"].includes(user.funcao);

  // ESCUTA EM TEMPO REAL
  useEffect(() => {
    const q = query(
      collection(db, "paradas"), 
      where("empresa_id", "==", user.empresa_id),
      orderBy("inicio", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Filtro de data no cliente (mais simples para Firestore NoSQL)
      let filtrada = lista;
      if (dataDe) {
        const dDe = new Date(dataDe + "T00:00:00");
        filtrada = filtrada.filter(p => (p as any).inicio.toDate() >= dDe);
      }
      if (dataAte) {
        const dAte = new Date(dataAte + "T23:59:59");
        filtrada = filtrada.filter(p => (p as any).inicio.toDate() <= dAte);
      }

      setParadas(filtrada);
    });

    return () => unsubscribe();
  }, [user.empresa_id, dataDe, dataAte]);

  const registrarInicio = async () => {
    if (!maquina) return alert("Qual a máquina?");
    await addDoc(collection(db, "paradas"), {
      maquina, problema: motivo, obs, criado_por: user.nome, 
      status: "Aberta", empresa_id: user.empresa_id, 
      inicio: Timestamp.now(), fim: null
    });
    setMaquina(""); setObs(""); setAba("relatorio");
  };

  const finalizarParada = async (id: string) => {
    const docRef = doc(db, "paradas", id);
    await updateDoc(docRef, { status: "Finalizada", fim: Timestamp.now() });
  };

  const gerarPDF = () => {
    const win = window.open("", "_blank");
    const html = `
      <html>
        <head><title>Relatório - ${user.empresa_id}</title>
        <style>body{font-family:sans-serif;padding:20px;} table{width:100%;border-collapse:collapse;margin-top:20px;} th,td{border:1px solid #ddd;padding:10px;text-align:left;} th{background:#f4f4f4;} h1{color:#3b82f6;}</style>
        </head>
        <body>
          <h1>Relatório ManuControl</h1>
          <p>Empresa: ${user.empresa_id} | Período: ${dataDe || 'Início'} - ${dataAte || 'Hoje'}</p>
          <table>
            <tr><th>Máquina</th><th>Motivo</th><th>Início</th><th>Status</th></tr>
            ${paradas.map(p => `<tr><td>${p.maquina}</td><td>${p.problema}</td><td>${p.inicio.toDate().toLocaleString()}</td><td>${p.status}</td></tr>`).join('')}
          </table>
        </body>
      </html>
    `;
    win?.document.write(html); win?.document.close(); win?.print();
  };

  // DASHBOARD DATA
  const motivosStats = MOTIVOS.map(m => ({
    nome: m, qtd: paradas.filter(p => p.problema === m).length
  })).sort((a,b) => b.qtd - a.qtd);

  return (
    <div style={mainBg}>
      <header style={headerStyle}>
        <div><h2 style={{margin:0, color: "#3b82f6"}}>{user.empresa_id}</h2><small style={{color: "#22c55e"}}>{user.nome} ({user.funcao})</small></div>
        <button onClick={onSair} style={btSair}>Sair</button>
      </header>

      <nav style={navStyle}>
        <button onClick={() => setAba("lançar")} style={{...tabStyle, color: aba === "lançar" ? "#fff" : "#64748b"}}>LANÇAR</button>
        <button onClick={() => setAba("relatorio")} style={{...tabStyle, color: aba === "relatorio" ? "#fff" : "#64748b"}}>HISTÓRICO</button>
        <button onClick={() => setAba("dashboard")} style={{...tabStyle, color: aba === "dashboard" ? "#fff" : "#64748b"}}>PAINEL</button>
      </nav>

      {(aba === "dashboard" || aba === "relatorio") && (
        <div style={{...cardStyle, marginBottom: "20px", padding: "15px"}}>
          <label style={labelStyle}>FILTRAR PERÍODO</label>
          <div style={{display: "flex", gap: "10px"}}>
            <input type="date" style={{...inStyle, marginBottom: 0}} onChange={e => setDataDe(e.target.value)} />
            <input type="date" style={{...inStyle, marginBottom: 0}} onChange={e => setDataAte(e.target.value)} />
          </div>
          {aba === "relatorio" && <button onClick={gerarPDF} style={{...btVerde, marginTop: "10px", background: "#3b82f6"}}>📥 EXPORTAR PDF</button>}
        </div>
      )}

      {aba === "lançar" && (
        <div style={cardForm}>
          <label style={labelStyle}>MÁQUINA</label>
          <input style={inStyle} value={maquina} onChange={e => setMaquina(e.target.value)} placeholder="Nº Máquina" />
          <label style={labelStyle}>MOTIVO</label>
          <select style={inStyle} value={motivo} onChange={e => setMotivo(e.target.value)}>{MOTIVOS.map(m => <option key={m} value={m}>{m}</option>)}</select>
          <label style={labelStyle}>OBSERVAÇÃO</label>
          <textarea style={inStyle} value={obs} onChange={e => setObs(e.target.value)} rows={3} placeholder="Detalhes..." />
          <button onClick={registrarInicio} style={btVermelho}>🚨 REGISTRAR PARADA</button>
        </div>
      )}

      {aba === "relatorio" && (
        <div>
          {paradas.map(p => (
            <div key={p.id} style={{ ...cardStyle, borderLeft: `6px solid ${p.status === "Aberta" ? "#ef4444" : "#22c55e"}` }}>
              <div style={{display: "flex", justifyContent: "space-between"}}><strong>MÁQUINA {p.maquina}</strong><span>{p.status}</span></div>
              <div style={{margin: "8px 0", fontSize: "14px"}}>{p.problema}</div>
              <div style={{fontSize: "10px", color: "#64748b"}}>{p.inicio.toDate().toLocaleString()}</div>
              {temPoder && p.status === "Aberta" && <button onClick={() => finalizarParada(p.id)} style={btFinalizar}>FINALIZAR ✅</button>}
            </div>
          ))}
        </div>
      )}

      {aba === "dashboard" && (
        <div style={cardForm}>
           <h4 style={{color: "#3b82f6", marginBottom: "15px"}}>MOTIVOS MAIS COMUNS</h4>
           {motivosStats.map(m => (
             <div key={m.nome} style={{marginBottom: "12px"}}>
               <div style={{display: "flex", justifyContent: "space-between", fontSize: "12px"}}><span>{m.nome}</span><span>{m.qtd}</span></div>
               <div style={{width: "100%", height: "6px", background: "#0f172a", borderRadius: "3px", marginTop: "4px"}}>
                 <div style={{width: `${(m.qtd / (paradas.length || 1)) * 100}%`, height: "100%", background: "#3b82f6", borderRadius: "3px"}}></div>
               </div>
             </div>
           ))}
        </div>
      )}
    </div>
  );
}

// --- ESTILOS GLASSMORPHISM ---
const mainBg: any = { padding: "15px", background: "#0f172a", minHeight: "100vh", color: "#f8fafc", fontFamily: "sans-serif" };
const cardForm: any = { background: "rgba(30, 41, 59, 0.7)", backdropFilter: "blur(10px)", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "24px", padding: "25px", boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.3)" };
const cardStyle: any = { background: "rgba(30, 41, 59, 0.5)", backdropFilter: "blur(8px)", border: "1px solid rgba(255, 255, 255, 0.05)", borderRadius: "18px", padding: "15px", marginBottom: "12px" };
const containerCenter: any = { padding: "60px 20px", textAlign: "center", background: "#0f172a", minHeight: "100vh" };
const headerStyle: any = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" };
const navStyle: any = { display: "flex", justifyContent: "space-around", marginBottom: "25px" };
const tabStyle: any = { padding: "10px", background: "none", border: "none", fontSize: "12px", fontWeight: "bold" };
const inStyle: any = { width: "100%", padding: "12px", marginBottom: "15px", borderRadius: "10px", background: "#0f172a", color: "#fff", border: "1px solid #334155", boxSizing: "border-box" };
const labelStyle: any = { fontSize: "11px", color: "#3b82f6", fontWeight: "bold", display: "block", marginBottom: "5px", textAlign: "left" };
const btVerde: any = { width: "100%", padding: "15px", background: "#22c55e", border: "none", color: "#fff", borderRadius: "12px", fontWeight: "bold" };
const btVermelho: any = { width: "100%", padding: "15px", background: "#ef4444", border: "none", color: "#fff", borderRadius: "12px", fontWeight: "bold" };
const btFinalizar: any = { width: "100%", padding: "10px", background: "#3b82f6", border: "none", color: "#fff", borderRadius: "10px", marginTop: "10px", fontWeight: "bold" };
const btSair: any = { background: "none", border: "1px solid #ef4444", color: "#ef4444", padding: "5px 12px", borderRadius: "8px", fontSize: "11px" };
const miniStat: any = { flex: 1, background: "rgba(15, 23, 42, 0.5)", padding: "15px", borderRadius: "15px", textAlign: "center" };
