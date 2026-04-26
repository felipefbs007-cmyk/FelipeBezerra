import React, { useState, useEffect } from "react";

const CONFIG = {
  url: "https://wcpmequbjkgsrckjfytr.supabase.co",
  anon: "sb_publishable_QylDyqJNjeGDEHNB2zWLIA_J5D9r0TJ"
};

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

// --- LOGIN/CADASTRO (Mantidos conforme sua hierarquia) ---
function TelaLogin({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const entrar = async () => {
    const res = await fetch(`${CONFIG.url}/rest/v1/operadores?nome=eq.${nome}&senha=eq.${senha}&select=*`, {
      headers: { "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` }
    });
    const dados = await res.json();
    if (dados.length > 0) onLogin(dados[0]);
    else alert("Usuário ou Senha incorretos!");
  };
  return (
    <div style={containerCenter}>
      <h1 style={{color: "#3b82f6", fontSize: "32px", fontWeight: "800"}}>ManuControl</h1>
      <div style={cardForm}>
        <input style={inStyle} placeholder="Usuário" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} type="password" placeholder="Senha" onChange={e => setSenha(e.target.value)} />
        <button onClick={entrar} style={btVerde}>ENTRAR</button>
        <p onClick={() => setView("cadastro")} style={{color: "#3b82f6", marginTop: "20px", cursor: "pointer", fontWeight: "bold"}}>Cadastrar Empresa/Usuário</p>
      </div>
    </div>
  );
}

function TelaCadastro({ onLogin, setView }: any) {
  const [nome, setNome] = useState("");
  const [senha, setSenha] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [cargo, setCargo] = useState(CARGOS[0]);
  const [codigo, setCodigo] = useState("");
  const cadastrar = async () => {
    if (!nome || !senha || !empresa || codigo !== CODIGO_AUTORIZACAO) return alert("Dados inválidos!");
    const res = await fetch(`${CONFIG.url}/rest/v1/operadores`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}`, "Prefer": "return=representation" },
      body: JSON.stringify({ nome, senha, funcao: cargo, empresa_id: empresa })
    });
    if (res.ok) { const d = await res.json(); onLogin(d[0]); }
  };
  return (
    <div style={containerCenter}>
      <div style={cardForm}>
        <h2 style={{color: "#fff", marginBottom: "20px"}}>Novo Registro</h2>
        <input style={inStyle} placeholder="Nome" onChange={e => setNome(e.target.value)} />
        <input style={inStyle} placeholder="Nome da Empresa" onChange={e => setEmpresa(e.target.value)} />
        <select style={inStyle} value={cargo} onChange={e => setCargo(e.target.value)}>{CARGOS.map(c => <option key={c} value={c}>{c}</option>)}</select>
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

  // Filtros de Data
  const [dataDe, setDataDe] = useState("");
  const [dataAte, setDataAte] = useState("");

  const temPoder = ["Contramestre", "Tc Líder", "Supervisor"].includes(user.funcao);

  const atualizar = async () => {
    let query = `${CONFIG.url}/rest/v1/paradas?empresa_id=eq.${user.empresa_id}&order=inicio.desc`;
    if (dataDe) query += `&inicio=gte.${dataDe}T00:00:00`;
    if (dataAte) query += `&inicio=lte.${dataAte}T23:59:59`;

    const res = await fetch(query, {
      headers: { "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` }
    });
    const dados = await res.json();
    if (Array.isArray(dados)) setParadas(dados);
  };

  useEffect(() => { atualizar(); }, [aba, dataDe, dataAte]);

  const registrarInicio = async () => {
    if (!maquina) return alert("Informe a máquina!");
    await fetch(`${CONFIG.url}/rest/v1/paradas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` },
      body: JSON.stringify({ maquina, problema: motivo, obs, criado_por: user.nome, status: "Aberta", empresa_id: user.empresa_id, inicio: new Date().toISOString() })
    });
    setMaquina(""); setObs(""); alert("Lançado!"); setAba("relatorio");
  };

  const finalizarParada = async (id: string) => {
    await fetch(`${CONFIG.url}/rest/v1/paradas?id=eq.${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "apikey": CONFIG.anon, "Authorization": `Bearer ${CONFIG.anon}` },
      body: JSON.stringify({ status: "Finalizada", fim: new Date().toISOString() })
    });
    atualizar();
  };

  const gerarPDF = () => {
    const win = window.open("", "_blank");
    const html = `
      <html>
        <head>
          <title>Relatório - ${user.empresa_id}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #333; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
            th { background: #f4f4f4; }
            h1 { color: #3b82f6; }
          </style>
        </head>
        <body>
          <h1>ManuControl: Relatório de Paradas</h1>
          <p><strong>Empresa:</strong> ${user.empresa_id} | <strong>Período:</strong> ${dataDe || 'Início'} até ${dataAte || 'Hoje'}</p>
          <table>
            <tr><th>Máquina</th><th>Motivo</th><th>Operador</th><th>Início</th><th>Fim</th><th>Status</th></tr>
            ${paradas.map(p => `
              <tr>
                <td>${p.maquina}</td>
                <td>${p.problema}</td>
                <td>${p.criado_por}</td>
                <td>${new Date(p.inicio).toLocaleString()}</td>
                <td>${p.fim ? new Date(p.fim).toLocaleString() : '-'}</td>
                <td>${p.status}</td>
              </tr>
            `).join('')}
          </table>
        </body>
      </html>
    `;
    win?.document.write(html);
    win?.document.close();
    win?.print();
  };

  // Cálculos do Dash
  const motivosStats = MOTIVOS.map(m => ({
    nome: m, qtd: paradas.filter(p => p.problema === m).length
  })).sort((a,b) => b.qtd - a.qtd);

  return (
    <div style={mainBg}>
      <header style={headerStyle}>
        <div><h2 style={{margin:0, color: "#3b82f6"}}>{user.empresa_id}</h2><small>{user.nome} ({user.funcao})</small></div>
        <button onClick={onSair} style={btSair}>Sair</button>
      </header>

      <nav style={navStyle}>
        <button onClick={() => setAba("lançar")} style={{...tabStyle, color: aba === "lançar" ? "#fff" : "#64748b"}}>LANÇAR</button>
        <button onClick={() => setAba("relatorio")} style={{...tabStyle, color: aba === "relatorio" ? "#fff" : "#64748b"}}>HISTÓRICO</button>
        <button onClick={() => setAba("dashboard")} style={{...tabStyle, color: aba === "dashboard" ? "#fff" : "#64748b"}}>PAINEL</button>
      </nav>

      {(aba === "dashboard" || aba === "relatorio") && (
        <div style={{...cardStyle, marginBottom: "20px", padding: "15px"}}>
          <label style={labelStyle}>FILTRAR POR DATA</label>
          <div style={{display: "flex", gap: "10px"}}>
            <input type="date" style={{...inStyle, marginBottom: 0}} onChange={e => setDataDe(e.target.value)} />
            <input type="date" style={{...inStyle, marginBottom: 0}} onChange={e => setDataAte(e.target.value)} />
          </div>
          {aba === "relatorio" && (
             <button onClick={gerarPDF} style={{...btVerde, marginTop: "10px", background: "#3b82f6"}}>📥 GERAR RELATÓRIO PDF</button>
          )}
        </div>
      )}

      {aba === "dashboard" && (
        <div>
          <div style={{display: "flex", gap: "10px", marginBottom: "20px"}}>
            <div style={miniStat}><small>Abertas</small><h2 style={{color: "#ef4444"}}>{paradas.filter(p => p.status === "Aberta").length}</h2></div>
            <div style={miniStat}><small>Finais</small><h2 style={{color: "#22c55e"}}>{paradas.filter(p => p.status === "Finalizada").length}</h2></div>
          </div>
          <div style={cardForm}>
            <h4 style={{color: "#3b82f6", marginBottom: "15px"}}>RANKING DE MOTIVOS</h4>
            {motivosStats.map(m => (
              <div key={m.nome} style={{marginBottom: "12px"}}>
                <div style={{display: "flex", justifyContent: "space-between", fontSize: "12px"}}><span>{m.nome}</span><span>{m.qtd}</span></div>
                <div style={{width: "100%", height: "6px", background: "#0f172a", borderRadius: "3px", marginTop: "4px"}}>
                  <div style={{width: `${(m.qtd / (paradas.length || 1)) * 100}%`, height: "100%", background: "#3b82f6", borderRadius: "3px"}}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {aba === "lançar" && (
        <div style={cardForm}>
          <label style={labelStyle}>MÁQUINA</label>
          <input style={inStyle} value={maquina} onChange={e => setMaquina(e.target.value)} placeholder="Tear" />
          <label style={labelStyle}>MOTIVO</label>
          <select style={inStyle} value={motivo} onChange={e => setMotivo(e.target.value)}>{MOTIVOS.map(m => <option key={m} value={m}>{m}</option>)}</select>
          <label style={labelStyle}>OBSERVAÇÃO</label>
          <textarea style={inStyle} value={obs} onChange={e => setObs(e.target.value)} placeholder="Opcional..." rows={3} />
          <button onClick={registrarInicio} style={btVermelho}>🚨 REGISTRAR PARADA</button>
        </div>
      )}

      {aba === "relatorio" && (
        <div>
          {paradas.map(p => (
            <div key={p.id} style={{ ...cardStyle, borderLeft: `6px solid ${p.status === "Aberta" ? "#ef4444" : "#22c55e"}` }}>
              <div style={{display: "flex", justifyContent: "space-between"}}><strong>MÁQUINA {p.maquina}</strong><span>{p.status}</span></div>
              <div style={{margin: "8px 0", fontSize: "14px"}}>{p.problema}</div>
              <div style={{fontSize: "10px", color: "#64748b"}}>{new Date(p.inicio).toLocaleString()}</div>
              {temPoder && p.status === "Aberta" && <button onClick={() => finalizarParada(p.id)} style={btFinalizar}>FINALIZAR</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- ESTILOS GLASS ---
const mainBg: any = { padding: "15px", background: "#0f172a", minHeight: "100vh", color: "#f8fafc", fontFamily: "sans-serif" };
const cardForm: any = { background: "rgba(30, 41, 59, 0.7)", backdropFilter: "blur(10px)", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "24px", padding: "25px" };
const cardStyle: any = { background: "rgba(30, 41, 59, 0.5)", backdropFilter: "blur(8px)", border: "1px solid rgba(255, 255, 255, 0.05)", borderRadius: "18px", padding: "15px", marginBottom: "12px" };
const miniStat: any = { flex: 1, background: "rgba(15, 23, 42, 0.5)", padding: "15px", borderRadius: "15px", textAlign: "center" };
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
