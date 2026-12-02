export const dias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export type Curso = { id: string; nome: string; descricao: string; meses: number };
export type Horario = { dia: number; inicio: string; fim: string };
export type Situacao = "planejada" | "ministrada" | "cancelada";
export type Aula = {
  id: string; data: string; inicio: string; fim: string; titulo: string;
  modulo: string; conteudo: string; atividade: string; registro: string;
  situacao: Situacao; publicada: boolean;
};
export type Turma = {
  id: string; cursoId: string; nome: string; inicio: string; codigo?: string;
  horarios: Horario[]; aulas: Aula[];
};
export type Dados = { cursos: Curso[]; turmas: Turma[] };

export function dataLocal(data: string) {
  return data.split("-").reverse().join("/");
}

export function minutos(inicio: string, fim: string) {
  const converter = (hora: string) => {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + m;
  };
  return converter(fim) - converter(inicio);
}

export function carga(total: number) {
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  return [horas ? `${horas}h` : "", resto || !horas ? `${resto}min` : ""].filter(Boolean).join(" ");
}

export function novaAula(data: string, inicio: string, fim: string): Aula {
  return {
    id: crypto.randomUUID(), data, inicio, fim, titulo: "", modulo: "",
    conteudo: "", atividade: "", registro: "", situacao: "planejada", publicada: false,
  };
}

export function gerarCalendario(inicio: string, meses: number, horarios: Horario[]) {
  const dia = new Date(`${inicio}T00:00:00Z`);
  const fim = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth() + meses + 1, 0));
  fim.setUTCDate(Math.min(dia.getUTCDate(), fim.getUTCDate()));
  const aulas: Aula[] = [];
  while (dia < fim) {
    const data = dia.toISOString().slice(0, 10);
    for (const horario of horarios.filter((item) => item.dia === dia.getUTCDay())) {
      aulas.push(novaAula(data, horario.inicio, horario.fim));
    }
    dia.setUTCDate(dia.getUTCDate() + 1);
  }
  return ordenarAulas(aulas);
}

export function ordenarAulas(aulas: Aula[]) {
  return [...aulas].sort((a, b) => `${a.data}T${a.inicio}`.localeCompare(`${b.data}T${b.inicio}`));
}
