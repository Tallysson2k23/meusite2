import type { Metadata } from "next";
import Link from "next/link";
import { FiArrowUpRight, FiBookOpen, FiCalendar, FiLayers } from "react-icons/fi";
import styles from "./cursos.module.css";

export const metadata: Metadata = { title: "Cursos" };

export default function Cursos() {
  return (
    <div className={`container ${styles.portal}`}>
      <header className={styles.hero}>
        <p className={styles.kicker}><FiBookOpen /> Comunidade de aprendizagem</p>
        <h1>Cursos e <span>aulas</span></h1>
        <p>Planeje o curso, acompanhe a rotina da turma e consulte as aulas em um só lugar.</p>
      </header>
      <div className={styles.areas}>
        <Link className={styles.area} href="/cursos/professor">
          <span className={styles.icon}><FiLayers /></span><FiArrowUpRight className={styles.arrow} />
          <h2>Área do professor</h2>
          <p>Cadastre cursos e turmas, monte o calendário e acompanhe o que já foi ensinado.</p>
        </Link>
        <Link className={styles.area} href="/cursos/aluno">
          <span className={styles.icon}><FiCalendar /></span><FiArrowUpRight className={styles.arrow} />
          <h2>Área do aluno</h2>
          <p>Consulte a programação e os conteúdos publicados para a turma.</p>
        </Link>
      </div>
    </div>
  );
}
