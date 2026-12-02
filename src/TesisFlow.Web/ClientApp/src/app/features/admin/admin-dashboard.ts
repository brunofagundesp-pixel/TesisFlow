import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthUrlPipe } from '../../core/auth-url';

type ChartMode = 'bars' | 'pie';
interface ChartDatum { label: string; value: number; color: string; icone?: string | null; }
interface DashboardFilters {
  dias: 7 | 30; inicio: string; fim: string; escola: string; projetoId: string;
  usuarioId: string; vinculo: string; status: string; prioridade: string; busca: string;
}
interface AdminDashboardData {
  dias: number; desde: string; ate: string; usuariosAtivos: number; tarefasCriadas: number;
  tarefasAtrasadas: number; tarefasResolvidas: number; tarefasEmAndamento: number; tarefasPrioridadeAlta: number;
  backlog: number; comentarios: number;
  tarefasPorUsuario: { id: number; nome: string; email: string; tarefasCriadas: number; tarefasConcluidas: number; tarefasAbertasAtribuidas: number; comentarios: number }[];
  tarefasPorEscola: { escola: string; total: number }[];
  tarefasPorStatus: { status: number; total: number }[];
  tarefasPorPrioridade: { prioridade: number; total: number }[];
  tarefasPorProjeto: { projetoId: number; projeto: string; icone: string | null; cor: string | null; total: number }[];
  tarefasAtencao: { id: number; chave: string | null; titulo: string; projeto: string; projetoIcone: string | null; projetoCor: string | null; escola: string | null; status: number; prioridade: number; dataEntrega: string | null; atrasada: boolean; responsaveis: { usuarioId: number; nome: string; foto: string | null }[] }[];
  escolasDisponiveis: string[];
  projetosDisponiveis: { id: number; nome: string }[];
  usuariosDisponiveis: { id: number; nome: string; email: string; ativo: boolean }[];
}

@Component({
  selector: 'app-admin-dashboard', standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatTooltipModule, RouterLink, AuthUrlPipe],
  templateUrl: './admin-dashboard.html', styleUrl: './admin-dashboard.scss',
})
export class AdminDashboardComponent implements OnInit {
  private api = inject(ApiService);
  dias = signal<7 | 30>(7);
  filtros: DashboardFilters = { dias: 7, inicio: '', fim: '', escola: '', projetoId: '', usuarioId: '', vinculo: 'todos', status: '', prioridade: '', busca: '' };
  filtrosAplicados = signal<DashboardFilters>({ ...this.filtros });
  modoGrafico = signal<ChartMode>('bars');
  filtrosAbertos = signal(false);
  dados = signal<AdminDashboardData | null>(null);
  carregando = signal(false);
  erro = signal(false);
  private readonly cores = ['#ff9418', '#438bff', '#a78bfa', '#20c997', '#f06595', '#ffd43b', '#22b8cf', '#ff6b6b', '#91a7ff', '#69db7c'];
  private readonly nomesStatus: Record<number, string> = { 1: 'Backlog', 2: 'A fazer', 3: 'Em andamento', 4: 'Em revisão', 5: 'Concluídas', 6: 'Canceladas' };
  private readonly nomesPrioridade: Record<number, string> = { 1: 'Baixa', 2: 'Média', 3: 'Alta', 4: 'Crítica' };
  private readonly coresPrioridade: Record<number, string> = { 1: '#20c997', 2: '#438bff', 3: '#ff9418', 4: '#ff6b6b' };
  graficos = computed(() => {
    const d = this.dados(); if (!d) return [];
    const escolas = d.tarefasPorEscola.map((e, i) => ({ label: e.escola, value: e.total, color: this.cores[i % this.cores.length] }));
    const comentarios = d.tarefasPorUsuario.filter(u => u.comentarios > 0).sort((a, b) => b.comentarios - a.comentarios).slice(0, 8)
      .map((u, i) => ({ label: u.nome?.trim() || u.email?.trim() || `Usuário #${u.id}`, value: u.comentarios, color: this.cores[i % this.cores.length] }));
    const status = d.tarefasPorStatus.map(s => ({ label: this.nomesStatus[s.status] ?? 'Outro', value: s.total, color: this.cores[(s.status - 1) % this.cores.length] }));
    const prioridades = (d.tarefasPorPrioridade ?? []).map(p => ({ label: this.nomesPrioridade[p.prioridade] ?? 'Outro', value: p.total, color: this.coresPrioridade[p.prioridade] ?? '#438bff' }));
    const projetos = (d.tarefasPorProjeto ?? []).map((p, i) => ({ label: p.projeto, value: p.total, color: this.cores[i % this.cores.length], icone: p.icone }));
    return [
      { key: 'status', title: 'Tarefas por status', icon: 'donut_small', items: status },
      { key: 'priority', title: 'Tarefas por prioridade', icon: 'flag', items: prioridades },
      { key: 'projects', title: 'Tarefas por projeto', icon: 'folder', items: projetos },
      { key: 'schools', title: 'Tarefas por escola', icon: 'school', items: escolas },
      { key: 'comments', title: 'Comentários por usuário no período', icon: 'forum', items: comentarios },
    ];
  });

  ngOnInit(): void { this.carregar(); }
  selecionarPeriodo(dias: 7 | 30): void {
    this.filtros.dias = dias;
    this.filtros.inicio = '';
    this.filtros.fim = '';
    this.aplicarFiltros();
  }
  aplicarFiltros(): void {
    this.dias.set(this.filtros.dias);
    this.filtrosAplicados.set({ ...this.filtros });
    this.carregar();
  }
  limparFiltros(): void {
    this.filtros = { dias: 7, inicio: '', fim: '', escola: '', projetoId: '', usuarioId: '', vinculo: 'todos', status: '', prioridade: '', busca: '' };
    this.aplicarFiltros();
  }
  carregar(): void {
    this.carregando.set(true); this.erro.set(false);
    const filtros = this.filtrosAplicados();
    const params = new URLSearchParams();
    if (filtros.inicio || filtros.fim) {
      if (filtros.inicio) params.set('inicio', filtros.inicio);
      if (filtros.fim) params.set('fim', filtros.fim);
    } else {
      params.set('dias', String(filtros.dias));
    }
    if (filtros.escola) params.set('escola', filtros.escola);
    if (filtros.projetoId) params.set('projetoId', filtros.projetoId);
    if (filtros.usuarioId) { params.set('usuarioId', filtros.usuarioId); params.set('vinculo', filtros.vinculo); }
    if (filtros.status) params.set('status', filtros.status);
    if (filtros.prioridade) params.set('prioridade', filtros.prioridade);
    if (filtros.busca.trim()) params.set('busca', filtros.busca.trim());
    this.api.get<AdminDashboardData>(`Administracao/dashboard?${params.toString()}`).subscribe({
      next: d => { this.dados.set(d); this.carregando.set(false); },
      error: () => { this.erro.set(true); this.carregando.set(false); },
    });
  }
  definirModo(modo: ChartMode): void { this.modoGrafico.set(modo); }
  alternarFiltros(): void { this.filtrosAbertos.update(aberto => !aberto); }
  usaDatasPersonalizadas(): boolean { return !!(this.filtros.inicio || this.filtros.fim); }
  rotuloPeriodoAtivo(): string {
    const f = this.filtrosAplicados();
    const fmt = (s: string) => s.split('-').reverse().join('/');
    if (f.inicio && f.fim) return `Período: ${fmt(f.inicio)} até ${fmt(f.fim)}`;
    if (f.inicio) return `Período: a partir de ${fmt(f.inicio)}`;
    if (f.fim) return `Período: até ${fmt(f.fim)}`;
    return `Últimos ${this.dias()} dias`;
  }
  filtrosAtivos(): number {
    const f = this.filtrosAplicados();
    return [f.inicio, f.fim, f.escola, f.projetoId, f.usuarioId, f.status, f.prioridade, f.busca.trim()].filter(Boolean).length;
  }
  maiorAtividadeUsuario(): number {
    const usuarios = this.dados()?.tarefasPorUsuario ?? [];
    return Math.max(1, ...usuarios.map(u => u.tarefasCriadas + u.tarefasConcluidas + u.tarefasAbertasAtribuidas + u.comentarios));
  }
  larguraAtividadeUsuario(u: AdminDashboardData['tarefasPorUsuario'][number]): string {
    const valor = u.tarefasCriadas + u.tarefasConcluidas + u.tarefasAbertasAtribuidas + u.comentarios;
    return `${valor ? Math.max(3, valor / this.maiorAtividadeUsuario() * 100) : 0}%`;
  }
  nomeUsuario(u: AdminDashboardData['tarefasPorUsuario'][number]): string {
    return u.nome?.trim() || u.email?.trim() || `Usuário #${u.id}`;
  }
  nomesResponsaveis(t: AdminDashboardData['tarefasAtencao'][number]): string {
    return t.responsaveis.map(r => r.nome).join(', ');
  }
  largura(valor: number, itens: ChartDatum[]): string {
    const maximo = Math.max(0, ...itens.map(i => i.value));
    return `${maximo ? Math.max(3, valor / maximo * 100) : 0}%`;
  }
  gradientePizza(itens: ChartDatum[]): string {
    const total = itens.reduce((soma, item) => soma + item.value, 0);
    if (!total) return 'conic-gradient(#41434b 0% 100%)';
    let inicio = 0;
    const fatias = itens.map(item => {
      const fim = inicio + item.value / total * 100;
      const fatia = `${item.color} ${inicio.toFixed(2)}% ${fim.toFixed(2)}%`;
      inicio = fim;
      return fatia;
    });
    return `conic-gradient(${fatias.join(', ')})`;
  }
  totalItens(itens: ChartDatum[]): number { return itens.reduce((soma, item) => soma + item.value, 0); }
  labelStatus(s: number): string { return this.nomesStatus[s] ?? 'Outro'; }
  labelPrioridade(p: number): string { return this.nomesPrioridade[p] ?? 'Outro'; }
  imprimirRelatorio(): void { window.print(); }
  exportarCsv(): void {
    const d = this.dados();
    if (!d) return;
    const esc = (v: unknown) => {
      const s = String(v ?? '').replace(/\r?\n/g, ' ');
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const linha = (cols: unknown[]) => cols.map(esc).join(';');
    const linhas: string[] = [
      linha(['Relatório Dashboard Administrativo', this.rotuloPeriodoAtivo()]),
      linha(['Gerado em', new Date().toLocaleString('pt-BR')]),
      '',
      linha(['INDICADORES', 'VALOR']),
      linha(['Tarefas criadas', d.tarefasCriadas]),
      linha(['Tarefas atrasadas', d.tarefasAtrasadas]),
      linha(['Concluídas (criadas no período)', d.tarefasResolvidas]),
      linha(['Em andamento', d.tarefasEmAndamento ?? 0]),
      linha(['Alta / Crítica em aberto', d.tarefasPrioridadeAlta ?? 0]),
      linha(['Backlog atual', d.backlog]),
      linha(['Comentários', d.comentarios]),
      linha(['Usuários ativos', d.usuariosAtivos]),
      '',
      linha(['TAREFAS POR STATUS', 'TOTAL']),
      ...d.tarefasPorStatus.map(s => linha([this.labelStatus(s.status), s.total])),
      '',
      linha(['TAREFAS POR PRIORIDADE', 'TOTAL']),
      ...(d.tarefasPorPrioridade ?? []).map(p => linha([this.labelPrioridade(p.prioridade), p.total])),
      '',
      linha(['TAREFAS POR PROJETO', 'TOTAL']),
      ...(d.tarefasPorProjeto ?? []).map(p => linha([p.projeto, p.total])),
      '',
      linha(['TAREFAS POR ESCOLA', 'TOTAL']),
      ...d.tarefasPorEscola.map(e => linha([e.escola, e.total])),
      '',
      linha(['ATIVIDADE POR USUÁRIO', 'E-MAIL', 'CRIADAS NO PERÍODO', 'CONCLUÍDAS (ATRIBUÍDAS)', 'PENDENTES (ATRIBUÍDAS)', 'COMENTÁRIOS']),
      ...d.tarefasPorUsuario.map(u => linha([this.nomeUsuario(u), u.email || '-', u.tarefasCriadas, u.tarefasConcluidas, u.tarefasAbertasAtribuidas, u.comentarios])),
      '',
      linha(['TAREFAS EM ATENÇÃO', 'TÍTULO', 'PROJETO', 'ESCOLA', 'PRIORIDADE', 'STATUS', 'ENTREGA', 'ATRASADA', 'RESPONSÁVEIS']),
      ...(d.tarefasAtencao ?? []).map(t => linha([
        t.chave || `#${t.id}`,
        t.titulo,
        t.projeto,
        t.escola || '-',
        this.labelPrioridade(t.prioridade),
        this.labelStatus(t.status),
        t.dataEntrega ? new Date(t.dataEntrega).toLocaleString('pt-BR') : '-',
        t.atrasada ? 'Sim' : 'Não',
        this.nomesResponsaveis(t) || '-'
      ])),
    ];
    const blob = new Blob(['\uFEFF' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
