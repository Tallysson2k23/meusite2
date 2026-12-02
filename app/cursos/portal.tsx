"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { FiArrowLeft, FiBookOpen, FiCalendar, FiCheckCircle, FiClock, FiPlus } from "react-icons/fi";
import { carga, dataLocal, dias, gerarCalendario, minutos, novaAula, ordenarAulas, type Aula, type Curso, type Dados, type Horario, type Situacao, type Turma } from "./planejamento";
import ImportarPDF, { aulaVazia } from "./importar-pdf";
import styles from "./cursos.module.css";

const chave = "pacovan-cursos-v1";
const vazio: Dados = { cursos: [], turmas: [] };
const situacoes: Record<Situacao, string> = { planejada: "Planejada", ministrada: "Ministrada", cancelada: "Cancelada" };
type Editor = { tipo: "curso"; curso?: Curso } | { tipo: "turma" } | { tipo: "aula"; aula: Aula } | null;

export default function Portal({ professor }: { professor: boolean }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [selecionada, selecionar] = useState("");
  const [acesso, definirAcesso] = useState("");
  const [erroAcesso, definirErroAcesso] = useState("");
  const [alterandoCodigo, alterarCodigo] = useState(false);
  const [editor, editar] = useState<Editor>(null);
  const [filtro, filtrar] = useState("todas");
  const [mes, escolherMes] = useState("");
  const [busca, buscar] = useState("");
  const [aviso, avisar] = useState("");
  const [erro, informarErro] = useState("");

  useEffect(() => {
    function carregar() {
      try {
        const salvo = localStorage.getItem(chave);
        setDados(salvo ? JSON.parse(salvo) : vazio);
      } catch {
        informarErro("Não foi possível ler os dados salvos neste navegador.");
      }
    }
    carregar();
    window.addEventListener("storage", carregar);
    return () => window.removeEventListener("storage", carregar);
  }, []);

  function salvar(atualizar: (anteriores: Dados) => Dados, mensagem: string) {
    try {
      const salvo = localStorage.getItem(chave);
      const novos = atualizar(salvo ? JSON.parse(salvo) : vazio);
      localStorage.setItem(chave, JSON.stringify(novos));
      setDados(novos);
      editar(null);
      informarErro("");
      avisar(mensagem);
      return true;
    } catch {
      informarErro("Não foi possível salvar a alteração. Confira a disponibilidade de espaço no navegador.");
      return false;
    }
  }

  function abrirEditor(proximo: Editor) {
    informarErro("");
    avisar("");
    editar(proximo);
  }

  const turmas = dados?.turmas.filter((item) => professor || (acesso && item.codigo === acesso)) ?? [];
  const turma = turmas.find((item) => item.id === selecionada) ?? turmas[0];
  const curso = dados?.cursos.find((item) => item.id === turma?.cursoId);
  const aulas = turma?.aulas.filter((aula) => professor || aula.publicada) ?? [];
  const ministradas = aulas.filter((aula) => aula.situacao === "ministrada");
  const previstas = aulas.filter((aula) => aula.situacao === "planejada");
  const total = previstas.length + ministradas.length;
  const progresso = total ? Math.round(ministradas.length / total * 100) : 0;
  const meses = [...new Set(aulas.map((aula) => aula.data.slice(0, 7)))];
  const aulasVisiveis = aulas.filter((aula) => {
    const texto = [aula.titulo, aula.modulo, aula.conteudo].join(" ").toLocaleLowerCase("pt-BR");
    return (filtro === "todas" || aula.situacao === filtro)
      && (!meses.includes(mes) || aula.data.startsWith(mes))
      && texto.includes(busca.trim().toLocaleLowerCase("pt-BR"));
  });

  return (
    <div className={`container ${styles.portal}`}>
      <Link className={styles.voltar} href="/cursos"><FiArrowLeft /> Cursos</Link>
      <header className={styles.cabecalho}>
        <div>
          <h1>Área do <span>{professor ? "professor" : "aluno"}</span></h1>
          <p>{professor ? "Organize seu planejamento e acompanhe o progresso de cada turma." : "Acompanhe o calendário e os conteúdos publicados para sua turma."}</p>
        </div>
        {professor && dados && <div className={styles.acoes}>
          <button className={styles.secundario} onClick={() => abrirEditor({ tipo: "curso" })}><FiPlus /> Novo curso</button>
          <button className={styles.primario} disabled={!dados.cursos.length} onClick={() => abrirEditor({ tipo: "turma" })}><FiPlus /> Nova turma</button>
        </div>}
      </header>
      <p className={styles.local}>Ambiente de demonstração · Dados disponíveis neste navegador.</p>
      {aviso && <p className={styles.aviso} role="status">{aviso}</p>}
      {erro && <p className={styles.erro} role="alert">{erro}</p>}
      {!dados && !erro && <p role="status">Carregando planejamento…</p>}

      {editor?.tipo === "curso" && <CursoForm key={editor.curso?.id ?? "novo"} curso={editor.curso} fechar={() => abrirEditor(null)} enviar={(cursoEditado) =>
        salvar((anterior) => ({
          ...anterior,
          cursos: anterior.cursos.some((item) => item.id === cursoEditado.id)
            ? anterior.cursos.map((item) => item.id === cursoEditado.id ? cursoEditado : item)
            : [...anterior.cursos, cursoEditado],
        }), "Curso salvo.")} />}

      {editor?.tipo === "turma" && dados && <TurmaForm codigos={dados.turmas.map((item) => item.codigo)} cursos={dados.cursos} fechar={() => abrirEditor(null)} enviar={(novaTurma) => {
        salvar((anterior) => ({ ...anterior, turmas: [...anterior.turmas, novaTurma] }), "Turma cadastrada e calendário gerado.");
        selecionar(novaTurma.id);
        alterarCodigo(false);
        definirErroAcesso("");
        filtrar("todas");
        escolherMes("");
        buscar("");
      }} />}

      {dados && !professor && !turma && <CodigoForm titulo="Entre na sua turma" rotulo="Acessar turma" erro={erroAcesso} enviar={(codigo) => {
        if (dados.turmas.some((item) => item.codigo === codigo)) {
          definirAcesso(codigo);
          definirErroAcesso("");
        } else {
          definirErroAcesso("Código não encontrado neste navegador. Confira o código com o professor.");
        }
      }} />}
      {dados && !professor && turma && <button className={styles.secundario} onClick={() => {
        definirAcesso("");
        filtrar("todas");
        escolherMes("");
        buscar("");
      }}>Trocar de turma</button>}
      {dados && (professor || turma) && <div className={styles.painel}>
        <aside className={styles.lateral}>
          <h2>Turmas</h2>
          {!turmas.length && <p>{professor ? "Nenhuma turma cadastrada." : "Nenhuma turma com aulas publicadas."}</p>}
          {turmas.map((item) => <button key={item.id} className={styles.turma} aria-pressed={item.id === turma?.id} onClick={() => {
            selecionar(item.id);
            alterarCodigo(false);
            definirErroAcesso("");
            abrirEditor(null);
            filtrar("todas");
            escolherMes("");
            buscar("");
          }}><FiCalendar /><span>{item.nome}<small>{dados.cursos.find((c) => c.id === item.cursoId)?.nome}</small></span></button>)}
          {professor && dados.cursos.length > 0 && <div className={styles.listaCursos}>
            <h2>Cursos cadastrados</h2>
            {dados.cursos.map((item) => <button className={styles.turma} key={item.id} onClick={() => abrirEditor({ tipo: "curso", curso: item })}><FiBookOpen /><span>{item.nome}<small>{item.meses} meses · Editar curso</small></span></button>)}
          </div>}
        </aside>
        <section className={styles.workspace} aria-label="Planejamento da turma">
          {!turma ? <div className={styles.vazio}>
            <span className={styles.icon}><FiBookOpen /></span>
            <h2>{professor ? (dados.cursos.length ? "Cadastre sua primeira turma" : "Cadastre seu primeiro curso") : "Aguardando aulas publicadas"}</h2>
            <p>{professor ? (dados.cursos.length ? "Defina a data de início e os horários para gerar o calendário." : "Defina o nome e a duração do curso para começar a organizar as turmas.") : "As aulas disponibilizadas pelo professor aparecerão aqui."}</p>
          </div> : <>
            <div className={styles.resumo}>
              <div className={styles.cabecalho}>
                <div>
                  <p className={styles.kicker}>{curso?.nome}</p>
                  <h2>{turma.nome}</h2>
                  {curso?.descricao && <p>{curso.descricao}</p>}
                  <p className={styles.horarios}>{turma.horarios.map((h) => `${dias[h.dia]} ${h.inicio}–${h.fim}`).join(" · ")} · {carga(turma.horarios.reduce((soma, h) => soma + minutos(h.inicio, h.fim), 0))}/semana</p>
                </div>
                {professor && <button className={styles.secundario} onClick={() => {
                  abrirEditor({ tipo: "aula", aula: novaAula(turma.inicio, turma.horarios[0].inicio, turma.horarios[0].fim) });
                  document.getElementById("agenda-turma")?.scrollIntoView({ block: "start" });
                }}><FiPlus /> Adicionar aula</button>}
              </div>
              {professor && <div className={styles.acoes}>
                <span>Código da turma: <strong>{turma.codigo ?? "Ainda não definido"}</strong></span>
                <button className={styles.secundario} onClick={() => {
                  alterarCodigo(!alterandoCodigo);
                  definirErroAcesso("");
                }}>{turma.codigo ? "Alterar código" : "Criar código"}</button>
              </div>}
              <div className={styles.metricas}>
                <div><FiCalendar /><strong>{aulas.length}</strong><span>{professor ? "No calendário" : "Publicadas"}</span></div>
                <div><FiCheckCircle /><strong>{ministradas.length}</strong><span>Ministradas</span></div>
                <div><FiClock /><strong>{previstas.length}</strong><span>Planejadas</span></div>
              </div>
              <div className={styles.progresso}><span>Progresso das aulas {professor ? "da turma" : "publicadas"}</span><strong>{progresso}%</strong></div>
              <progress value={progresso} max={100} aria-label="Progresso das aulas" />
            </div>
            {professor && alterandoCodigo && <CodigoForm titulo="Código da turma" rotulo="Salvar código" erro={erroAcesso} enviar={(codigo) => {
              if (dados.turmas.some((item) => item.id !== turma.id && item.codigo === codigo)) {
                definirErroAcesso("Esse código já pertence a outra turma.");
                return;
              }
              salvar((anterior) => ({ ...anterior, turmas: anterior.turmas.map((item) => item.id === turma.id ? { ...item, codigo } : item) }), "Código salvo.");
              alterarCodigo(false);
            }} />}
            {professor && <ImportarPDF key={turma.id} aulas={aulas} aplicar={(planejadas) => salvar((anterior) => ({
              ...anterior,
              turmas: anterior.turmas.map((item) => item.id === turma.id ? {
                ...item,
                aulas: item.aulas.map((aula) => aulaVazia(aula) ? planejadas.find((plano) => plano.id === aula.id) ?? aula : aula),
              } : item),
            }), planejadas.some((aula) => aula.publicada) ? "Planejamento importado e publicado." : "Planejamento importado como rascunho.")} />}
            <div id="agenda-turma" className={styles.cabecalho}>
              <h2>Calendário de aulas</h2>
              <div className={styles.filtros}>
                <input aria-label="Buscar por tema ou módulo" placeholder="Buscar por tema ou módulo" value={busca} onChange={(e) => buscar(e.target.value)} />
                <select aria-label="Filtrar por mês" value={meses.includes(mes) ? mes : ""} onChange={(e) => escolherMes(e.target.value)}>
                  <option value="">Todos os meses</option>
                  {meses.map((valor) => <option key={valor} value={valor}>{dataLocal(valor)}</option>)}
                </select>
                <select aria-label="Filtrar por situação" value={filtro} onChange={(e) => filtrar(e.target.value)}>
                  <option value="todas">Todas as situações</option>
                  {Object.entries(situacoes).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
                </select>
              </div>
            </div>
            {editor?.tipo === "aula" && !aulas.some((aula) => aula.id === editor.aula.id) && <AulaForm key={editor.aula.id} aula={editor.aula} fechar={() => abrirEditor(null)} enviar={salvarAula} />}
            {!aulasVisiveis.length && <p className={styles.vazio}>{!professor && !aulas.length ? "O professor ainda não publicou aulas para esta turma." : "Nenhuma aula encontrada."}</p>}
            <div className={styles.agenda}>
              {aulasVisiveis.map((aula) => editor?.tipo === "aula" && editor.aula.id === aula.id ?
                <AulaForm key={aula.id} aula={aula} fechar={() => abrirEditor(null)} enviar={salvarAula} /> :
                <details key={aula.id} className={styles.aula}>
                  <summary>
                    <span className={styles.data}>{dataLocal(aula.data)}<small>{aula.inicio}–{aula.fim}</small></span>
                    <span className={styles.tema}>{aula.titulo || "Tema a definir"}{aula.modulo && <small>{aula.modulo}</small>}</span>
                    <span className={styles.situacao} data-situacao={aula.situacao}>{situacoes[aula.situacao]}</span>
                  </summary>
                  <div className={styles.detalhes}>
                    {aula.conteudo && <div><h3>Conteúdo programado</h3><p>{aula.conteudo}</p></div>}
                    {aula.atividade && <div><h3>Atividade</h3><p>{aula.atividade}</p></div>}
                    {professor && aula.registro && <div><h3>Registro do professor</h3><p>{aula.registro}</p></div>}
                    {professor && <div className={styles.acoes}><button className={styles.secundario} onClick={() => abrirEditor({ tipo: "aula", aula })}>Editar aula</button><span>{aula.publicada ? "Publicada para os alunos" : "Rascunho do professor"}</span></div>}
                  </div>
                </details>)}
            </div>
          </>}
        </section>
      </div>}
    </div>
  );

  function salvarAula(aula: Aula) {
    if (!turma) return;
    salvar((anterior) => ({
      ...anterior,
      turmas: anterior.turmas.map((item) => item.id === turma.id
        ? { ...item, aulas: ordenarAulas([...item.aulas.filter((original) => original.id !== aula.id), aula]) }
        : item),
    }), "Aula salva.");
  }
}

function texto(form: FormData, campo: string) {
  return String(form.get(campo) ?? "").trim();
}

function AcoesForm({ fechar, rotulo = "Salvar" }: { fechar: () => void; rotulo?: string }) {
  return <div className={styles.acoes}><button className={styles.primario} type="submit">{rotulo}</button><button className={styles.secundario} type="button" onClick={fechar}>Cancelar</button></div>;
}

function CursoForm({ curso, enviar, fechar }: { curso?: Curso; enviar: (curso: Curso) => void; fechar: () => void }) {
  return <form className={styles.formulario} onSubmit={(e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!texto(form, "nome")) return;
    enviar({ id: curso?.id ?? crypto.randomUUID(), nome: texto(form, "nome"), descricao: texto(form, "descricao"), meses: Number(form.get("meses")) });
  }}>
    <h2>{curso ? "Editar curso" : "Novo curso"}</h2>
    <div className={styles.campos}>
      <label>Nome do curso<input name="nome" placeholder="Ex. Tecnologia da Informação" defaultValue={curso?.nome} required maxLength={120} /></label>
      <label>Duração em meses<input name="meses" type="number" min="1" max="36" defaultValue={curso?.meses ?? 12} required /></label>
    </div>
    <label>Descrição<textarea name="descricao" rows={2} defaultValue={curso?.descricao} maxLength={1000} /></label>
    {curso && <p>A duração é usada para gerar o calendário das próximas turmas.</p>}
    <AcoesForm fechar={fechar} />
  </form>;
}

function TurmaForm({ cursos, codigos, enviar, fechar }: { cursos: Curso[]; codigos: (string | undefined)[]; enviar: (turma: Turma) => void; fechar: () => void }) {
  const [horarios, definirHorarios] = useState<Horario[]>([{ dia: 1, inicio: "19:00", fim: "21:00" }]);
  const [erro, informarErro] = useState("");
  const semanal = horarios.reduce((soma, h) => soma + Math.max(0, minutos(h.inicio, h.fim) || 0), 0);

  function cadastrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const curso = cursos.find((item) => item.id === texto(form, "curso"));
    const nome = texto(form, "nome");
    const inicio = texto(form, "inicio");
    if (!curso || !nome) return;
    const codigo = texto(form, "codigo").toUpperCase();
    if (codigos.includes(codigo)) {
      informarErro("Esse código já pertence a outra turma.");
      return;
    }
    if (horarios.some((h) => minutos(h.inicio, h.fim) <= 0)) {
      informarErro("O fim de cada horário precisa ser posterior ao início.");
      return;
    }
    if (horarios.some((h, i) => horarios.slice(i + 1).some((outro) => h.dia === outro.dia && h.inicio < outro.fim && outro.inicio < h.fim))) {
      informarErro("Há horários sobrepostos no mesmo dia.");
      return;
    }
    enviar({ id: crypto.randomUUID(), cursoId: curso.id, nome, inicio, codigo, horarios, aulas: gerarCalendario(inicio, curso.meses, horarios) });
  }

  function alterarHorario(indice: number, valores: Partial<Horario>) {
    definirHorarios(horarios.map((item, atual) => atual === indice ? { ...item, ...valores } : item));
    informarErro("");
  }

  return <form className={styles.formulario} onSubmit={cadastrar}>
    <h2>Nova turma</h2>
    <div className={styles.campos}>
      <label>Curso<select name="curso" required>{cursos.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
      <label>Nome da turma<input name="nome" placeholder="Ex. TI 2027 · Turma A" maxLength={120} required /></label>
      <CampoCodigo />
      <label>Data de início<input name="inicio" type="date" min="1900-01-01" max="9995-12-31" required /></label>
    </div>
    <fieldset>
      <legend>Horários semanais · {carga(semanal)}/semana</legend>
      {horarios.map((h, i) => <div className={styles.horario} key={i}>
        <label>Dia<select value={h.dia} onChange={(e) => alterarHorario(i, { dia: Number(e.target.value) })}>{dias.map((dia, valor) => <option key={dia} value={valor}>{dia}</option>)}</select></label>
        <label>Início<input type="time" value={h.inicio} onChange={(e) => alterarHorario(i, { inicio: e.target.value })} required /></label>
        <label>Fim<input type="time" value={h.fim} onChange={(e) => alterarHorario(i, { fim: e.target.value })} required /></label>
        {horarios.length > 1 && <button className={styles.secundario} type="button" aria-label={`Remover horário ${i + 1}`} onClick={() => {
          definirHorarios(horarios.filter((_, indice) => indice !== i));
          informarErro("");
        }}>Remover</button>}
      </div>)}
      <button className={styles.secundario} type="button" onClick={() => definirHorarios([...horarios, { dia: (horarios[horarios.length - 1].dia + 1) % 7, inicio: "19:00", fim: "21:00" }])}><FiPlus /> Adicionar horário</button>
    </fieldset>
    {erro && <p className={styles.erro} role="alert">{erro}</p>}
    <AcoesForm fechar={fechar} rotulo="Cadastrar e gerar calendário" />
  </form>;
}

function AulaForm({ aula, enviar, fechar }: { aula: Aula; enviar: (aula: Aula) => void; fechar: () => void }) {
  const [erro, informarErro] = useState("");
  return <form className={styles.formulario} onSubmit={(e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const inicio = texto(form, "inicio");
    const fim = texto(form, "fim");
    const titulo = texto(form, "titulo");
    const situacao = texto(form, "situacao") as Situacao;
    if (minutos(inicio, fim) <= 0) {
      informarErro("O fim da aula precisa ser posterior ao início.");
      return;
    }
    if (!titulo && (situacao === "ministrada" || form.has("publicada"))) {
      informarErro("Preencha o tema para registrar uma aula ministrada ou exibi-la aos alunos.");
      return;
    }
    enviar({ ...aula, titulo, inicio, fim, data: texto(form, "data"), modulo: texto(form, "modulo"), conteudo: texto(form, "conteudo"),
      atividade: texto(form, "atividade"), registro: texto(form, "registro"), situacao, publicada: form.has("publicada") });
  }}>
    <h2>Planejamento da aula</h2>
    <div className={styles.campos}>
      <label>Tema<input name="titulo" defaultValue={aula.titulo} maxLength={160} /></label>
      <label>Módulo<input name="modulo" defaultValue={aula.modulo} maxLength={120} /></label>
      <label>Data<input name="data" type="date" min="1900-01-01" max="9999-12-31" defaultValue={aula.data} required /></label>
      <label>Início<input name="inicio" type="time" defaultValue={aula.inicio} required /></label>
      <label>Fim<input name="fim" type="time" defaultValue={aula.fim} required /></label>
      <label>Situação<select name="situacao" defaultValue={aula.situacao}>{Object.entries(situacoes).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}</select></label>
    </div>
    <label>Conteúdo programado<textarea name="conteudo" defaultValue={aula.conteudo} rows={3} maxLength={Math.max(8000, aula.conteudo.length)} /></label>
    <label>Atividade ou exercício<textarea name="atividade" defaultValue={aula.atividade} rows={2} maxLength={4000} /></label>
    <label>Registro do que foi abordado e pendências (visível no painel do professor)<textarea name="registro" defaultValue={aula.registro} rows={2} maxLength={4000} /></label>
    <label className={styles.checkbox}><input name="publicada" type="checkbox" defaultChecked={aula.publicada} /> Exibir na área do aluno</label>
    {erro && <p className={styles.erro} role="alert">{erro}</p>}
    <AcoesForm fechar={fechar} rotulo="Salvar aula" />
  </form>;
}

function CampoCodigo() {
  return <label>Código da turma<input name="codigo" placeholder="Ex. TI2027A" pattern={String.raw`[A-Za-z0-9\-]{4,32}`} title="Use de 4 a 32 letras, números ou hífens." autoComplete="off" required /></label>;
}

function CodigoForm({ titulo, rotulo, erro, enviar }: { titulo: string; rotulo: string; erro: string; enviar: (codigo: string) => void }) {
  return <form className={styles.formulario} onSubmit={(event) => {
    event.preventDefault();
    enviar(texto(new FormData(event.currentTarget), "codigo").toUpperCase());
  }}>
    <h2>{titulo}</h2>
    <CampoCodigo />
    {erro && <p className={styles.erro} role="alert">{erro}</p>}
    <div className={styles.acoes}><button type="submit" className={styles.primario}>{rotulo}</button></div>
  </form>;
}