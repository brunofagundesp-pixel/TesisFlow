import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

type ChartMode = 'bars' | 'pie';
interface ChartDatum { label: string; value: number; color: string; }
interface DashboardFilters {
  dias: 7 | 30; inicio: string; fim: string; escola: string; projetoId: string;
  usuarioId: string; vinculo: string; status: string; prioridade: string; busca: string;
}
interface AdminDashboardData {
  dias: number; desde: string; ate: string; usuariosAtivos: number; tarefasCriadas: number;
  tarefasAbertas: number; tarefasResolvidas: number; backlog: number; comentarios: number;
  tarefasPorUsuario: { id: number; nome: string; email: string; tarefasCriadas: number; tarefasAbertasCriadas: number; tarefasAbertasAtribuidas: number; comentarios: number }[];
  tarefasPorEscola: { escola: string; total: number }[];
  tarefasPorStatus: { status: number; total: number }[];
  escolasDisponiveis: string[];
  projetosDisponiveis: { id: number; nome: string }[];
  usuariosDisponiveis: { id: number; nome: string; email: string; ativo: boolean }[];
}

@Component({
  selector: 'app-admin-dashboard', standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterLink],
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
  graficos = computed(() => {
    const d = this.dados(); if (!d) return [];
    const escolas = d.tarefasPorEscola.map((e, i) => ({ label: e.escola, value: e.total, color: this.cores[i % this.cores.length] }));
    const comentarios = d.tarefasPorUsuario.filter(u => u.comentarios > 0).sort((a, b) => b.comentarios - a.comentarios).slice(0, 8)
      .map((u, i) => ({ label: u.nome?.trim() || u.email?.trim() || `Usuário #${u.id}`, value: u.comentarios, color: this.cores[i % this.cores.length] }));
    const nomes: Record<number, string> = { 1: 'Backlog', 2: 'A fazer', 3: 'Em andamento', 4: 'Em revisão', 5: 'Concluídas', 6: 'Canceladas' };
    const status = d.tarefasPorStatus.map(s => ({ label: nomes[s.status] ?? 'Outro', value: s.total, color: this.cores[(s.status - 1) % this.cores.length] }));
    return [
      { key: 'status', title: 'Tarefas por status', icon: 'donut_small', items: status },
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
    return Math.max(1, ...usuarios.map(u => u.tarefasCriadas + u.tarefasAbertasCriadas + u.tarefasAbertasAtribuidas + u.comentarios));
  }
  larguraAtividadeUsuario(u: AdminDashboardData['tarefasPorUsuario'][number]): string {
    const valor = u.tarefasCriadas + u.tarefasAbertasCriadas + u.tarefasAbertasAtribuidas + u.comentarios;
    return `${valor ? Math.max(3, valor / this.maiorAtividadeUsuario() * 100) : 0}%`;
  }
  nomeUsuario(u: AdminDashboardData['tarefasPorUsuario'][number]): string {
    return u.nome?.trim() || u.email?.trim() || `Usuário #${u.id}`;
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
}
