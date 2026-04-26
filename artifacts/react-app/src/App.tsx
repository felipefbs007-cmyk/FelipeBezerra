import React, { useState, useEffect } from "react";

// --- CONFIGURAÇÃO ---
const CONFIG = {
  url: "https://wcpmequbjkgsrckjfytr.supabase.co",
  anon: "sb_publishable_QylDyqJNjeGDEHNB2zWLIA_J5D9r0TJ"
};

const CARGOS = ["Tecelão", "Ajudante", "Contramestre", "Tc Líder", "Supervisor"];
const MOTIVOS = ["Falha Mecânica", "Falha Elétrica", "Falta de Material", "Setup / Troca", "Ajuste Fino", "Outro"];
const CODIGO_AUTORIZACAO = "2931";

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [view, setView] = useState<"login" | "cadastro">("login");

  if (!user) {
    return view === "login" ? 
      <TelaLogin onLogin={setUser} irParaCadastro={() => setView("cadastro")} /> : 
      <TelaCadastro onLogin={setUser} irParaLogin={() => setView("login")} />;
  }

  return <TelaPrincipal user={user} onSair={() => setUser(null)} />;
}

// --- TELA DE LOGIN ---
function TelaLogin({ onLogin, irParaCadastro }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const entrar = async () => {
    try {
      const res = await fetch(`${CONFIG.url}/rest/v1/operadores?nome=eq.${nome}&senha=eq.${senha}&select=*`, {
        headers: { "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` }
      });
      const dados = await res.json();
      if (dados.length > 0) onLogin(dados[0]);
      else alert("❌ Nome ou senha incorretos!");
    } catch (e) { alert("Erro de conexão!"); }
  };
  return (
    <div style={containerCenter}>
      <h1 style={{color: "#3b82f6", fontSize: "32px", marginBottom: "10px"}}>ManuControl</h1>
      <p style={{color: "#64748b", marginBottom: "30px"}}>Gestão de Paradas Têxteis</p>
      <div style={cardForm}>
        <input style={inStyle} placeholder="Usuário" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <button onClick={entrar} style={btVerde}>ENTRAR</button>
        <p onClick={irParaCadastro} style={{marginTop: "20px", color: "#94a3b8", textAlign: "center", fontSize: "14px"}}>
          Novo usuário? <span style={{color: "#3b82f6", fontWeight: "bold"}}>Cadastrar</span>
        </p>
      </div>
    </div>
  );
}

// --- TELA DE CADASTRO ---
function TelaCadastro({ onLogin, irParaLogin }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [cargo, setCargo] = useState(CARGOS[0]);
  const [codigo, setCodigo] = useState("");

  const cadastrar = async () => {
    if (!nome || !senha || codigo !== CODIGO_AUTORIZACAO) return alert("Verifique os campos!");
    const res = await fetch(`${CONFIG.url}/rest/v1/operadores`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}`, "Prefer": "return=representation" },
      body: JSON.stringify({ nome, senha, funcao: cargo })
    });
    if (res.ok) { const d = await res.json(); onLogin(d[0]); }
    else alert("Erro: Nome já existe!");
  };

  return (
    <div style={containerCenter}>
      <div style={cardForm}>
        <h2 style={{color: "#3b82f6", marginBottom: "20px"}}>Novo Operador</h2>
        <input style={inStyle} placeholder="Nome Completo" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <select style={inStyle} value={cargo} onChange={e => setCargo(e.target.value)}>
          {CARGOS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input style={inStyle} placeholder="Código da Fábrica" onChange={e => setCodigo(e.target.value)} />
        <button onClick={cadastrar} style={btVerde}>CADASTRAR</button>
        <p onClick={irParaLogin} style={{marginTop: "20px", color: "#94a3b8", textAlign: "center"}}>Voltar</p>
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

  const eMaster = ["Contramestre", "Tc Líder", "Supervisor"].includes(user.funcao);

  const atualizar = async () => {
    try {
      const res = await fetch(`${CONFIG.url}/rest/v1/paradas?order=inicio.desc`, {
        headers: { "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` }
      });
      const dados = await res.json();
      if (Array.isArray(dados)) setParadas(dados);
    } catch (e) { console.error(e); }
  };

  useEffect(() => { atualizar(); const t = setInterval(atualizar, 15000); return () => clearInterval(t); }, []);

  const registrarInicio = async () => {
    if (!maquina) return alert("Qual a máquina?");
    const res = await fetch(`${CONFIG.url}/rest/v1/paradas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` },
      body: JSON.stringify({ maquina, problema: motivo, obs, criado_por: user.nome, status: "Aberta", inicio: new Date().toISOString() })
    });
    if (res.ok) { setMaquina(""); setObs(""); alert("✅ Registrado!"); atualizar(); }
  };

  const finalizarParada = async (id: string) => {
    const res = await fetch(`${CONFIG.url}/rest/v1/paradas?id=eq.${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` },
      body: JSON.stringify({ status: "Finalizada", fim: new Date().toISOString() })
    });
    if (res.ok) atualizar();
  };

  const stats = {
    total: paradas.length,
    abertas: paradas.filter(p => p.status === "Aberta").length,
    finalizadas: paradas.filter(p => p.status === "Finalizada").length,
    porMotivo: MOTIVOS.map(m => ({
      nome: m,
      qtd: paradas.filter(p => p.problema === m).length
    })).sort((a,b) => b.qtd - a.qtd)
  };

  return (
    <div style={{ padding: "15px", background: "#0f172a", minHeight: "100vh", color: "#f8fafc", fontFamily: "sans-serif" }}>
      <header style={headerStyle}>
        <div>
          <h2 style={{margin:0, color: "#3b82f6", fontSize: "20px"}}>ManuControl</h2>
          <span style={{fontSize: "12px", color: "#94a3b8"}}>{user.nome} • {user.funcao}</span>
        </div>
        <button onClick={onSair} style={btSair}>Sair</button>
      </header>

      <nav style={navStyle}>
        <button onClick={() => setAba("lançar")} style={{...tabStyle, color: aba === "lançar" ? "#3b82f6" : "#64748b", borderBottom: aba === "lançar" ? "2px solid #3b82f6" : "none"}}>Lançar</button>
        <button onClick={() => setAba("relatorio")} style={{...tabStyle, color: aba === "relatorio" ? "#3b82f6" : "#64748b", borderBottom: aba === "relatorio" ? "2px solid #3b82f6" : "none"}}>Histórico</button>
        <button onClick={() => setAba("dashboard")} style={{...tabStyle, color: aba === "dashboard" ? "#3b82f6" : "#64748b", borderBottom: aba === "dashboard" ? "2px solid #3b82f6" : "none"}}>Painel</button>
      </nav>

      {aba === "lançar" && (
        <div style={cardForm}>
          <label style={labelStyle}>MÁQUINA</label>
          <input style={inStyle} value={maquina} onChange={e => setMaquina(e.target.value)} placeholder="Ex: 12" />
          <label style={labelStyle}>MOTIVO</label>
          <select style={inStyle} value={motivo} onChange={e => setMotivo(e.target.value)}>
            {MOTIVOS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <label style={labelStyle}>OBSERVAÇÃO</label>
          <textarea style={inStyle} value={obs} onChange={e => setObs(e.target.value)} placeholder="Detalhes..." rows={3} />
          <button onClick={registrarInicio} style={btVermelho}>🚨 REGISTRO PARADA</button>
        </div>
      )}

      {aba === "relatorio" && (
        <div>
          {paradas.map(p => (
            <div key={p.id} style={{ ...cardStyle, borderLeft: `5px solid ${p.status === "Aberta" ? "#ef4444" : "#22c55e"}` }}>
              <div style={{display: "flex", justifyContent: "space-between"}}>
                <span style={{fontWeight: "bold"}}>MÁQUINA {p.maquina}</span>
                <span style={{fontSize: "10px", color: p.status === "Aberta" ? "#fca5a5" : "#6ee7b7"}}>{p.status}</span>
              </div>
              <div style={{fontSize: "13px", color: "#cbd5e1", marginTop: "5px"}}>{p.problema}</div>
              <div style={{fontSize: "10px", marginTop: "10px", color: "#64748b"}}>{new Date(p.inicio).toLocaleTimeString()} • {p.criado_por}</div>
              {eMaster && p.status === "Aberta" && (
                <button onClick={() => finalizarParada(p.id)} style={btFinalizar}>FINALIZAR</button>
              )}
            </div>
          ))}
        </div>
      )}

      {aba === "dashboard" && (
        <div>
          <div style={{display: "flex", gap: "10px", marginBottom: "20px"}}>
            <div style={statCard}><small>Total</small><h2>{stats.total}</h2></div>
            <div style={{...statCard, borderBottomColor: "#ef4444"}}><small>Abertas</small><h2>{stats.abertas}</h2></div>
            <div style={{...statCard, borderBottomColor: "#22c55e"}}><small>Fim</small><h2>{stats.finalizadas}</h2></div>
          </div>
          <div style={cardForm}>
            <h4 style={{fontSize: "12px", color: "#3b82f6", marginBottom: "15px"}}>MOTIVOS</h4>
            {stats.porMotivo.map(m => (
              <div key={m.nome} style={{marginBottom: "10px"}}>
                <div style={{display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "3px"}}>
                  <span>{m.nome}</span><span>{m.qtd}</span>
                </div>
                <div style={{width: "100%", height: "6px", background: "#0f172a", borderRadius: "3px"}}>
                  <div style={{width: `${(m.qtd / (stats.total || 1)) * 100}%`, height: "100%", background: "#3b82f6", borderRadius: "3px"}}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// --- ESTILOS (O QUE ESTAVA DANDO ERRO) ---
const containerCenter: any = { padding: "40px 20px", textAlign: "center", background: "#0f172a", minHeight: "100vh" };
const headerStyle: any = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" };
const navStyle: any = { display: "flex", justifyContent: "space-around", marginBottom: "20px", borderBottom: "1px solid #1e293b" };
const tabStyle: any = { padding: "10px 15px", background: "none", border: "none", fontSize: "14px", fontWeight: "600", cursor: "pointer" };
const cardForm: any = { background: "#1e293b", padding: "20px", borderRadius: "16px" };
const inStyle: any = { width: "100%", padding: "14px", marginBottom: "15px", borderRadius: "10px", background: "#0f172a", color: "#fff", border: "1px solid #334155", fontSize: "16px", boxSizing: "border-box" };
const labelStyle: any = { fontSize: "11px", color: "#3b82f6", fontWeight: "bold", display: "block", marginBottom: "5px" };
const btVerde: any = { width: "100%", padding: "16px", background: "#22c55e", border: "none", color: "#fff", borderRadius: "12px", fontWeight: "bold" };
const btVermelho: any = { width: "100%", padding: "16px", background: "#f87171", border: "none", color: "#fff", borderRadius: "12px", fontWeight: "bold" };
const btFinalizar: any = { width: "100%", padding: "8px", background: "#3b82f6", border: "none", color: "#fff", borderRadius: "8px", marginTop: "10px", fontWeight: "bold" };
const btSair: any = { background: "none", border: "1px solid #ef4444", color: "#ef4444", padding: "5px 12px", borderRadius: "8px", fontSize: "11px" };
const cardStyle: any = { background: "#1e293b", padding: "15px", marginBottom: "12px", borderRadius: "12px" };
const statCard: any = { flex: 1, background: "#1e293b", padding: "15px", borderRadius: "12px", textAlign: "center", borderBottom: "3px solid #3b82f6" };
