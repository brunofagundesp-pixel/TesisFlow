import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener, ViewChild, ElementRef, NgZone } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CdkDragDrop, CdkDropList, CdkDrag,
  CdkDropListGroup, moveItemInArray, transferArrayItem,
} from '@angular/cdk/drag-drop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Subscription, forkJoin, switchMap, EMPTY } from 'rxjs';
import { ProjetoService } from '../projetos/projeto.service';
import { QuadroConfiguracaoService } from '../projetos/quadro-configuracao.service';
import { TarefaService } from './tarefa.service';
import { GlobalTaskDialogComponent } from '../../shared/global-task-dialog';
import { DefinirHorarioDialogComponent } from '../../shared/definir-horario-dialog';
import { TarefaDetalheModalComponent } from '../projetos/tarefa-detalhe-modal';
import { DuplicarTarefaDialogComponent } from './duplicar-tarefa-dialog';
import { ProjetoMembroDialogComponent } from '../projetos/projeto-membro-dialog';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { AuthService } from '../../core/services/auth.service';
import { AuthUrlPipe } from '../../core/auth-url';
import { MeuDiaService } from '../../core/services/meu-dia.service';
import { NotificacaoService } from '../../core/services/notificacao.service';
import { Projeto, Tarefa, StatusTarefa, PrioridadeTarefa, QuadroConfiguracao, TarefaSave, TarefaMove, Categoria } from '../../core/models';
import { CategoriaService } from '../categorias/categoria.service';
import { toDateTimeLocal, toUtcIso } from '../../core/utils/date.util';
import { membrosEfetivos } from '../../core/utils/projeto.util';
import { normalizarTexto } from '../../core/utils/texto.util';

interface ColunaKanban {
  status: StatusTarefa;
  titulo: string;
  cor: string;
  tarefas: Tarefa[];
}

interface ConfeteParticle {
  left: string;
  delay: string;
  cor: string;
  tamanho: string;
  duracao: string;
  rotacao: string;
  tx: string;
  ty: string;
}

const CORES_STATUS: Record<number, string> = {
  [StatusTarefa.Backlog]: '#94a3b8',
  [StatusTarefa.Fazer]: '#3b82f6',
  [StatusTarefa.Andamento]: '#f59e0b',
  [StatusTarefa.Revisao]: '#8b5cf6',
  [StatusTarefa.Feito]: '#16a34a',
  [StatusTarefa.Cancelado]: '#ef4444',
};

const TITULOS_STATUS: Record<number, string> = {
  [StatusTarefa.Backlog]: 'Backlog',
  [StatusTarefa.Fazer]: 'A Fazer',
  [StatusTarefa.Andamento]: 'Em Andamento',
  [StatusTarefa.Revisao]: 'Revisao',
  [StatusTarefa.Feito]: 'Concluido',
  [StatusTarefa.Cancelado]: 'Cancelado',
};

@Component({
  selector: 'app-kanban',
  standalone: true,
  imports: [CommonModule, CdkDropList, CdkDrag, CdkDropListGroup, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatMenuModule, MatChipsModule, MatBadgeModule, MatDividerModule, MatTooltipModule, MatSnackBarModule, RouterLink, FormsModule, AuthUrlPipe],
  templateUrl: './kanban.html',
  styleUrl: './kanban.scss',
})
export class KanbanComponent implements OnInit, OnDestroy {
  readonly StatusTarefa = StatusTarefa;

  private boardEl: HTMLElement | null = null;

  @ViewChild('board') set board(ref: ElementRef<HTMLElement> | undefined) {
    this.boardEl = ref?.nativeElement ?? null;
    this.configurarObserverScroll();
  }

  mostrarMinimapa = false;
  minimapaColunas: { status: StatusTarefa; left: number; width: number }[] = [];
  viewportMinimapa = { left: 0, width: 0 };
  private resizeObserver?: ResizeObserver;
  private minimapDrag = false;

  mostrarConfetti = false;
  confettiKey = 0;
  confeteParticles: ConfeteParticle[] = [];
  private confettiTimeout?: ReturnType<typeof setTimeout>;

  projeto?: Projeto;
  colunas: ColunaKanban[] = [];
  quadrosConfig: QuadroConfiguracao[] = [];
  loading = true;
  erro = '';
  viewAtiva: 'quadros' | 'lista' | 'calendario' = 'quadros';
  tarefaMenu: Tarefa | null = null;
  menuPos = { top: 0, left: 0 };
  prioridadeMenu: Tarefa | null = null;
  prioridadeMenuPos = { top: 0, left: 0 };
  statusMenu: Tarefa | null = null;
  statusMenuPos = { top: 0, left: 0 };
  private paramsSub?: Subscription;

  todasTarefas: Tarefa[] = [];
  private tarefaCriadaSub?: Subscription;
  private ignorarProximaCriacao = false;
  tarefasFiltradas: Tarefa[] = [];
  somenteMinhas = false;
  termoBusca = '';

  tipoOrdenacao: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao' | null = null;
  direcaoOrdenacao: 'asc' | 'desc' = 'asc';

  selecionadas = new Set<number>();
  acaoEmMassa: 'status' | 'prioridade' | 'data' | null = null;
  valorEmMassa: number | null = null;
  valorEmMassaData: string | null = null;
  valorEmMassaTocado = false;

  filtroStatus = new Set<number>();
  filtroPrioridade = new Set<number>();
  filtroTipo = new Set<number>();
  filtroResponsavel = new Set<number>();
  filtroEscola = new Set<string>();
  filtroContato = new Set<string>();
  filtroPeriodo: string | null = null;
  escolaBusca = '';
  contatoBusca = '';

  filtroCategoriaAtiva: 'status' | 'prioridade' | 'tipo' | 'responsavel' | 'escola' | 'contato' | 'periodo' = 'status';

  readonly statusEntries: [number, string][] = [
    [StatusTarefa.Backlog, 'Backlog'],
    [StatusTarefa.Fazer, 'A Fazer'],
    [StatusTarefa.Andamento, 'Em Andamento'],
    [StatusTarefa.Revisao, 'Revisao'],
    [StatusTarefa.Feito, 'Concluido'],
    [StatusTarefa.Cancelado, 'Cancelado'],
  ];
  readonly prioridadeEntries: [number, string][] = [
    [PrioridadeTarefa.Baixa, 'Baixa'],
    [PrioridadeTarefa.Media, 'Media'],
    [PrioridadeTarefa.Alta, 'Alta'],
    [PrioridadeTarefa.Critica, 'Critica'],
  ];

  readonly periodoOpcoes: { key: string; label: string }[] = [
    { key: 'hoje', label: 'Hoje' },
    { key: 'ontem', label: 'Ontem' },
    { key: '7d', label: 'Últimos 7 dias' },
    { key: '30d', label: 'Últimos 30 dias' },
    { key: 'mes', label: 'Este mês' },
    { key: 'ano', label: 'Este ano' },
  ];

  periodoRange(key: string): { inicio: Date; fim: Date } {
    const now = new Date();
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
    if (key === 'hoje') return { inicio: startOfDay(now), fim: endOfDay(now) };
    if (key === 'ontem') {
      const d = new Date(now); d.setDate(d.getDate() - 1);
      return { inicio: startOfDay(d), fim: endOfDay(d) };
    }
    if (key === '7d') {
      const d = new Date(now); d.setDate(d.getDate() - 6);
      return { inicio: startOfDay(d), fim: endOfDay(now) };
    }
    if (key === '30d') {
      const d = new Date(now); d.setDate(d.getDate() - 29);
      return { inicio: startOfDay(d), fim: endOfDay(now) };
    }
    if (key === 'mes') {
      return { inicio: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0), fim: endOfDay(now) };
    }
    if (key === 'ano') {
      return { inicio: new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0), fim: endOfDay(now) };
    }
    return { inicio: startOfDay(now), fim: endOfDay(now) };
  }
  categorias: Categoria[] = [];

  get filtroCount(): number {
    return this.filtroStatus.size + this.filtroPrioridade.size + this.filtroTipo.size + this.filtroResponsavel.size + this.filtroEscola.size + this.filtroContato.size + (this.filtroPeriodo ? 1 : 0);
  }

  get escolasDisponiveis(): string[] {
    const termo = normalizarTexto(this.escolaBusca);
    const nomes = new Set<string>();
    for (const t of this.todasTarefas) {
      if (t.colegioNome) nomes.add(t.colegioNome);
    }
    return [...nomes]
      .filter(n => !termo || normalizarTexto(n).includes(termo))
      .sort((a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' }));
  }

  get contatosDisponiveis(): string[] {
    const termo = normalizarTexto(this.contatoBusca);
    const nomes = new Set<string>();
    for (const t of this.todasTarefas) {
      if (t.contatoNome) nomes.add(t.contatoNome);
    }
    return [...nomes]
      .filter(n => !termo || normalizarTexto(n).includes(termo))
      .sort((a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' }));
  }

  get membrosEfetivosProjeto() {
    return membrosEfetivos(this.projeto, this.auth.usuario());
  }

  get quantidadeSelecionada(): number {
    return this.selecionadas.size;
  }

  get algumaSelecionada(): boolean {
    return this.selecionadas.size > 0;
  }

  get todasSelecionadas(): boolean {
    return this.tarefasFiltradas.length > 0 && this.tarefasFiltradas.every(t => this.selecionadas.has(t.id));
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private projetoService: ProjetoService,
    private quadroService: QuadroConfiguracaoService,
    private tarefaService: TarefaService,
    private categoriaService: CategoriaService,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    public auth: AuthService,
    public meuDiaService: MeuDiaService,
    private notificacaoService: NotificacaoService,
    private snackbar: MatSnackBar,
    private ngZone: NgZone,
  ) {}

  ngOnInit() {
    this.meuDiaService.inicializar();
    this.tarefaCriadaSub = this.tarefaService.tarefaCriada$.subscribe(tarefa => {
      if (this.ignorarProximaCriacao) {
        this.ignorarProximaCriacao = false;
        return;
      }
      if (!this.projeto || tarefa.projetoId !== this.projeto.id) return;
      if (this.todasTarefas.some(t => t.id === tarefa.id)) return;
      this.todasTarefas = [...this.todasTarefas, tarefa];
      this.aplicarFiltros();
      this.cdr.detectChanges();
    });
    this.paramsSub = this.route.params.pipe(
      switchMap(params => {
        const id = Number(params['id']);
        if (!id) {
          this.erro = 'Projeto invalido.';
          this.loading = false;
          this.cdr.markForCheck();
          return EMPTY;
        }

        this.loading = true;
        this.erro = '';
        this.cdr.markForCheck();

        return forkJoin({
          projeto: this.projetoService.obter(id),
          tarefas: this.tarefaService.listarPorProjeto(id),
          quadros: this.quadroService.listarPorProjeto(id),
          categorias: this.categoriaService.listarPorProjeto(id),
        });
      })
    ).subscribe({
      next: ({ projeto, tarefas, quadros, categorias }) => {
        this.projeto = projeto;
        this.todasTarefas = tarefas;
        this.quadrosConfig = quadros;
        this.categorias = categorias;
        this.colunas = this.construirColunas(quadros);
        this.aplicarFiltros();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.erro = 'Erro ao carregar o projeto. Verifique se a API esta rodando.';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  ngOnDestroy() {
    this.tarefaCriadaSub?.unsubscribe();
    this.paramsSub?.unsubscribe();
    this.resizeObserver?.disconnect();
  }

  private configurarObserverScroll() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;

    if (this.boardEl) {
      this.atualizarMinimapa();
      this.resizeObserver = new ResizeObserver(() => {
        this.ngZone.run(() => this.atualizarMinimapa());
      });
      this.resizeObserver.observe(this.boardEl);
    } else {
      this.mostrarMinimapa = false;
    }
  }

  onBoardScroll() {
    this.atualizarMinimapa();
  }

  private atualizarMinimapa() {
    const el = this.boardEl;
    if (!el) return;

    const scrollW = el.scrollWidth;
    const clientW = el.clientWidth;

    if (scrollW <= clientW + 4) {
      this.mostrarMinimapa = false;
      return;
    }

    this.mostrarMinimapa = true;

    const boardRect = el.getBoundingClientRect();
    const colunasEls = el.querySelectorAll<HTMLElement>('.kanban-coluna');

    const segs: { status: StatusTarefa; left: number; width: number }[] = [];
    colunasEls.forEach((col, i) => {
      const r = col.getBoundingClientRect();
      const left = r.left - boardRect.left + el.scrollLeft;
      segs.push({
        status: this.colunas[i]?.status ?? StatusTarefa.Backlog,
        left: (left / scrollW) * 100,
        width: (r.width / scrollW) * 100,
      });
    });

    this.minimapaColunas = segs;
    this.viewportMinimapa = {
      left: (el.scrollLeft / scrollW) * 100,
      width: (clientW / scrollW) * 100,
    };
  }

  onMinimapPointerDown(event: PointerEvent) {
    this.minimapDrag = true;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.moverMinimap(event);
    event.preventDefault();
  }

  onMinimapPointerMove(event: PointerEvent) {
    if (!this.minimapDrag) return;
    this.moverMinimap(event);
  }

  onMinimapPointerUp(event: PointerEvent) {
    this.minimapDrag = false;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  }

  private moverMinimap(event: PointerEvent) {
    const el = this.boardEl;
    if (!el) return;

    const track = event.currentTarget as HTMLElement;
    const rect = track.getBoundingClientRect();
    if (rect.width === 0) return;

    const frac = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    el.scrollLeft = frac * el.scrollWidth - el.clientWidth / 2;
  }

  carregarTarefas(projetoId: number) {
    this.tarefaService.listarPorProjeto(projetoId).subscribe({
      next: tarefas => {
        this.todasTarefas = tarefas;
        this.aplicarFiltros();
        this.cdr.detectChanges();
      },
      error: err => console.error('Erro ao carregar tarefas:', err),
    });
  }

  aplicarFiltros() {
    this.selecionadas.clear();
    this.fecharAcaoEmMassa();
    this.limiteSemData = this.semDataPorPagina;
    let tarefas = this.todasTarefas;

    const termo = this.termoBusca.trim().toLowerCase();
    if (termo) {
      tarefas = tarefas.filter(t =>
        t.titulo.toLowerCase().includes(termo) ||
        (t.chave?.toLowerCase() ?? '').includes(termo) ||
        (t.descricao?.toLowerCase() ?? '').includes(termo) ||
        (t.colegioNome?.toLowerCase() ?? '').includes(termo)
      );
    }

    if (this.filtroStatus.size > 0) {
      tarefas = tarefas.filter(t => this.filtroStatus.has(t.status));
    }
    if (this.filtroPrioridade.size > 0) {
      tarefas = tarefas.filter(t => this.filtroPrioridade.has(t.prioridade));
    }
    if (this.filtroTipo.size > 0) {
      tarefas = tarefas.filter(t => this.filtroTipo.has(t.tipo));
    }
    if (this.filtroResponsavel.size > 0) {
      tarefas = tarefas.filter(t => t.responsaveis.some(r => this.filtroResponsavel.has(r.id)));
    }
    if (this.filtroEscola.size > 0) {
      tarefas = tarefas.filter(t => t.colegioNome && this.filtroEscola.has(t.colegioNome));
    }
    if (this.filtroContato.size > 0) {
      tarefas = tarefas.filter(t => t.contatoNome && this.filtroContato.has(t.contatoNome));
    }

    if (this.filtroPeriodo) {
      const range = this.periodoRange(this.filtroPeriodo);
      tarefas = tarefas.filter(t => {
        if (!t.dataConclusao) return false;
        const d = new Date(t.dataConclusao);
        return d >= range.inicio && d <= range.fim;
      });
    }

    if (this.somenteMinhas) {
      const uid = this.auth.usuario()?.id;
      if (uid != null) {
        tarefas = tarefas.filter(t => t.responsaveis.some(r => r.id === uid));
      }
    }

    tarefas = this.ordenarTarefas(tarefas);

    this.tarefasFiltradas = tarefas;
    this.distribuirTarefas(tarefas);
  }

  ordenar(coluna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao') {
    if (this.tipoOrdenacao === coluna) {
      this.direcaoOrdenacao = this.direcaoOrdenacao === 'asc' ? 'desc' : 'asc';
    } else {
      this.tipoOrdenacao = coluna;
      this.direcaoOrdenacao = 'asc';
    }
    this.aplicarFiltros();
  }

  sortIcone(coluna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao'): string {
    if (this.tipoOrdenacao !== coluna) return 'unfold_more';
    return this.direcaoOrdenacao === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  sortTooltip(coluna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao'): string {
    switch (coluna) {
      case 'titulo':
        return 'Ordenar título: A → Z / Z → A';
      case 'escola':
        return 'Ordenar escola: A → Z / Z → A';
      case 'status':
        return 'Ordenar status: Backlog → Concluído / inverso';
      case 'prioridade':
        return 'Ordenar prioridade: Baixa → Crítica / inverso';
      case 'entrega':
        return 'Ordenar entrega: mais próxima → mais distante / inverso';
      case 'responsavel':
        return 'Ordenar responsável: A → Z / Z → A';
      case 'criacao':
        return 'Ordenar criação: mais antiga → mais recente / inverso';
    }
  }

  sortMenuColuna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao' | null = null;
  sortMenuPos = { top: 0, left: 0 };

  toggleSortMenu(event: Event, coluna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao') {
    if (this.sortMenuColuna === coluna) {
      this.sortMenuColuna = null;
      return;
    }
    this.sortMenuColuna = coluna;
    const el = (event.target as HTMLElement).closest('.th-menu-btn') ?? (event.target as HTMLElement);
    const rect = el.getBoundingClientRect();
    this.sortMenuPos = { top: rect.bottom + 6, left: rect.right - 150 };
  }

  limparOrdenacao(coluna: 'titulo' | 'escola' | 'status' | 'prioridade' | 'entrega' | 'responsavel' | 'criacao') {
    this.sortMenuColuna = null;
    if (this.tipoOrdenacao === coluna) {
      this.tipoOrdenacao = null;
      this.direcaoOrdenacao = 'asc';
      this.aplicarFiltros();
    }
  }

  private ordenarTarefas(tarefas: Tarefa[]): Tarefa[] {
    if (!this.tipoOrdenacao) return [...tarefas].sort((a, b) => Number(a.status === StatusTarefa.Feito) - Number(b.status === StatusTarefa.Feito));

    const dir = this.direcaoOrdenacao === 'asc' ? 1 : -1;
    const coluna = this.tipoOrdenacao;

    const texto = (v: string | null | undefined) => (v ?? '').toLocaleLowerCase();
    const compararTexto = (a: string | null | undefined, b: string | null | undefined) =>
      texto(a).localeCompare(texto(b), 'pt', { sensitivity: 'base' });

    const nomeResponsavel = (t: Tarefa) => t.responsaveis[0]?.nome ?? '';

    const dataEntrega = (t: Tarefa) => t.dataEntrega ? new Date(t.dataEntrega).getTime() : Number.POSITIVE_INFINITY;
    const dataCriacao = (t: Tarefa) => t.dataCriacao ? new Date(t.dataCriacao).getTime() : 0;

    return [...tarefas].sort((a, b) => {
      const concluidas = Number(a.status === StatusTarefa.Feito) - Number(b.status === StatusTarefa.Feito);
      if (concluidas !== 0) return concluidas;
      switch (coluna) {
        case 'titulo':
          return compararTexto(a.titulo, b.titulo) * dir;
        case 'escola':
          return compararTexto(a.colegioNome, b.colegioNome) * dir;
        case 'status':
          return (a.status - b.status) * dir;
        case 'prioridade':
          return (a.prioridade - b.prioridade) * dir;
        case 'entrega':
          return (dataEntrega(a) - dataEntrega(b)) * dir;
        case 'responsavel':
          return compararTexto(nomeResponsavel(a), nomeResponsavel(b)) * dir;
        case 'criacao':
          return (dataCriacao(a) - dataCriacao(b)) * dir;
        default:
          return 0;
      }
    });
  }

  limparFiltros() {
    this.termoBusca = '';
    this.somenteMinhas = false;
    this.filtroStatus.clear();
    this.filtroPrioridade.clear();
    this.filtroTipo.clear();
    this.filtroResponsavel.clear();
    this.filtroEscola.clear();
    this.filtroContato.clear();
    this.filtroPeriodo = null;
    this.escolaBusca = '';
    this.contatoBusca = '';
    this.aplicarFiltros();
  }

  toggleMinhasTarefas() {
    this.somenteMinhas = !this.somenteMinhas;
    this.aplicarFiltros();
  }

  trocarView(view: 'quadros' | 'lista' | 'calendario') {
    this.viewAtiva = view;
    this.limparSelecao();
  }

  mesAtual = new Date();

  get mesLabel(): string {
    return this.mesAtual.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  get diasCalendario(): { data: Date; noMes: boolean }[] {
    const ano = this.mesAtual.getFullYear();
    const mes = this.mesAtual.getMonth();
    const primeiro = new Date(ano, mes, 1);
    const deslocamento = (primeiro.getDay() + 6) % 7; // segunda-feira = 0
    const inicio = new Date(ano, mes, 1 - deslocamento);

    const dias: { data: Date; noMes: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      dias.push({ data: d, noMes: d.getMonth() === mes });
    }
    return dias;
  }

  private chaveData(d: Date): string {
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  tarefasDoDia(data: Date): Tarefa[] {
    const chave = this.chaveData(data);
    return this.tarefasFiltradas.filter(t => !t.criando && t.dataEntrega && this.chaveData(new Date(t.dataEntrega)) === chave);
  }

  limiteSemData = 20;
  readonly semDataPorPagina = 20;

  get tarefasSemData(): Tarefa[] {
    return this.tarefasFiltradas.filter(t => !t.criando && !t.dataEntrega).slice(0, this.limiteSemData);
  }

  onSemDataScroll(event: Event) {
    const el = event.target as HTMLElement;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
      this.limiteSemData += this.semDataPorPagina;
    }
  }

  ehHoje(data: Date): boolean {
    const hoje = new Date();
    return data.getFullYear() === hoje.getFullYear()
      && data.getMonth() === hoje.getMonth()
      && data.getDate() === hoje.getDate();
  }

  mudarMes(delta: number): void {
    const m = this.mesAtual;
    this.mesAtual = new Date(m.getFullYear(), m.getMonth() + delta, 1);
  }

  irHoje(): void {
    this.mesAtual = new Date();
  }

  toggleSelecao(tarefa: Tarefa, event: Event) {
    event.stopPropagation();
    if (this.selecionadas.has(tarefa.id)) {
      this.selecionadas.delete(tarefa.id);
    } else {
      this.selecionadas.add(tarefa.id);
    }
    this.cdr.detectChanges();
  }

  toggleSelecionarTodas() {
    if (this.todasSelecionadas) {
      this.selecionadas.clear();
    } else {
      this.tarefasFiltradas.forEach(t => this.selecionadas.add(t.id));
    }
    this.cdr.detectChanges();
  }

  abrirAcaoEmMassa(acao: 'status' | 'prioridade' | 'data') {
    this.acaoEmMassa = acao;
    this.valorEmMassa = null;
    this.valorEmMassaData = null;
    this.valorEmMassaTocado = false;
    this.cdr.detectChanges();
  }

  fecharAcaoEmMassa() {
    this.acaoEmMassa = null;
    this.valorEmMassa = null;
    this.valorEmMassaData = null;
    this.valorEmMassaTocado = false;
  }

  limparSelecao() {
    this.selecionadas.clear();
    this.fecharAcaoEmMassa();
    this.cdr.detectChanges();
  }

  salvarEmMassa() {
    const ids = [...this.selecionadas];
    const usuarioId = this.auth.usuario()?.id;

    const concluir = () => {
      this.limparSelecao();
      if (this.projeto) this.carregarTarefas(this.projeto.id);
    };

    if (this.acaoEmMassa === 'data') {
      if (!this.valorEmMassaData) return;
      this.tarefaService.alterarDataEntregaEmMassa(ids, toUtcIso(this.valorEmMassaData), usuarioId).subscribe({
        next: () => { this.snackbar.open('Data de entrega atualizada.', 'OK', { duration: 3000 }); concluir(); },
        error: () => this.snackbar.open('Não foi possível atualizar a data de entrega.', 'OK', { duration: 3000 }),
      });
      return;
    }

    if (this.valorEmMassa == null) {
      this.valorEmMassaTocado = true;
      return;
    }

    if (this.acaoEmMassa === 'status') {
      this.tarefaService.alterarStatusEmMassa(ids, this.valorEmMassa as StatusTarefa, usuarioId).subscribe({
        next: () => { this.snackbar.open('Status atualizado.', 'OK', { duration: 3000 }); concluir(); },
        error: () => this.snackbar.open('Não foi possível atualizar o status.', 'OK', { duration: 3000 }),
      });
    } else if (this.acaoEmMassa === 'prioridade') {
      this.tarefaService.alterarPrioridadeEmMassa(ids, this.valorEmMassa as PrioridadeTarefa, usuarioId).subscribe({
        next: () => { this.snackbar.open('Prioridade atualizada.', 'OK', { duration: 3000 }); concluir(); },
        error: () => this.snackbar.open('Não foi possível atualizar a prioridade.', 'OK', { duration: 3000 }),
      });
    }
  }

  excluirSelecionadas() {
    const ids = [...this.selecionadas];
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        titulo: 'Excluir tarefas',
        mensagem: `${ids.length} ${ids.length === 1 ? 'tarefa será' : 'tarefas serão'} excluída(s) permanentemente. Esta ação não pode ser desfeita.`,
        textoConfirmacao: 'excluir',
      },
    });

    dialogRef.afterClosed().subscribe(confirmado => {
      if (!confirmado) return;
      this.tarefaService.excluirEmMassa(ids).subscribe({
        next: () => {
          this.snackbar.open('Tarefas excluídas.', 'OK', { duration: 3000 });
          this.limparSelecao();
          if (this.projeto) this.carregarTarefas(this.projeto.id);
        },
        error: () => this.snackbar.open('Não foi possível excluir as tarefas.', 'OK', { duration: 3000 }),
      });
    });
  }

  toggleFiltro(tipo: 'status' | 'prioridade' | 'tipo' | 'responsavel', valor: number) {
    const filtro = this[`filtro${tipo.charAt(0).toUpperCase() + tipo.slice(1)}` as keyof this] as unknown as Set<number>;
    if (filtro.has(valor)) {
      filtro.delete(valor);
    } else {
      filtro.add(valor);
    }
    this.aplicarFiltros();
  }

  toggleFiltroEscola(valor: string) {
    if (this.filtroEscola.has(valor)) {
      this.filtroEscola.delete(valor);
    } else {
      this.filtroEscola.add(valor);
    }
    this.aplicarFiltros();
  }

  toggleFiltroContato(valor: string) {
    if (this.filtroContato.has(valor)) {
      this.filtroContato.delete(valor);
    } else {
      this.filtroContato.add(valor);
    }
    this.aplicarFiltros();
  }

  distribuirTarefas(tarefas: Tarefa[]) {
    for (const coluna of this.colunas) {
      coluna.tarefas = tarefas
        .filter(t => t.status === coluna.status)
        .sort((a, b) => a.ordem - b.ordem);
    }
  }

  get hasResults(): boolean {
    return this.colunas.some(c => c.tarefas.length > 0);
  }

  construirColunasPadrao(): ColunaKanban[] {
    return Object.entries(CORES_STATUS).map(([status, cor]) => ({
      status: Number(status) as StatusTarefa,
      titulo: TITULOS_STATUS[Number(status)] || '',
      cor,
      tarefas: [],
    }));
  }

  private construirColunas(quadros: QuadroConfiguracao[]): ColunaKanban[] {
    if (quadros.length > 0) {
      return quadros.map(q => ({
        status: q.status,
        titulo: q.titulo,
        cor: CORES_STATUS[q.status] || '#94a3b8',
        tarefas: [],
      }));
    }
    return this.construirColunasPadrao();
  }

  soltar(event: CdkDragDrop<Tarefa[]>, novoStatus: StatusTarefa) {
    const itens: TarefaMove[] = [];

    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      this.coletarOrdens(event.container.data, novoStatus, itens);
    } else {
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex,
      );
      const tarefa = event.container.data[event.currentIndex];
      tarefa.status = novoStatus;
      tarefa.ordem = event.currentIndex;

      if (novoStatus === StatusTarefa.Feito) {
        this.dispararConfetti();
      }

      // Sempre inclui a tarefa movida com o novo status, mesmo que ordem===índice
      itens.push({ id: tarefa.id, status: novoStatus, ordem: event.currentIndex, usuarioId: this.auth.usuario()?.id });

      // Ajusta as demais tarefas da coluna destino que foram deslocadas (pulando a já incluída)
      this.coletarOrdens(event.container.data, novoStatus, itens, tarefa.id);

      const statusOrigem = event.previousContainer.data.length > 0
        ? event.previousContainer.data[0].status
        : null;
      if (statusOrigem != null) {
        this.coletarOrdens(event.previousContainer.data, statusOrigem, itens);
      }
    }

    this.cdr.markForCheck();

    if (itens.length > 0) {
      this.tarefaService.reordenar(itens).subscribe({
        error: err => console.error('Erro ao reordenar tarefas:', err),
      });
    }
  }

  private coletarOrdens(tarefas: Tarefa[], status: StatusTarefa, itens: TarefaMove[], skipId?: number) {
    tarefas.forEach((t, i) => {
      if (t.id === skipId) return;
      if (t.ordem !== i) {
        t.ordem = i;
        itens.push({ id: t.id, status, ordem: i, usuarioId: this.auth.usuario()?.id });
      }
    });
  }

  prioridadeLabel(p: PrioridadeTarefa): string {
    const labels: Record<number, string> = {
      [PrioridadeTarefa.Baixa]: 'Baixa', [PrioridadeTarefa.Media]: 'Media',
      [PrioridadeTarefa.Alta]: 'Alta', [PrioridadeTarefa.Critica]: 'Critica',
    };
    return labels[p] || 'Media';
  }

  prioridadeIcone(p: PrioridadeTarefa): string {
    const icones: Record<number, string> = {
      [PrioridadeTarefa.Baixa]: 'arrow_downward',
      [PrioridadeTarefa.Media]: 'drag_handle',
      [PrioridadeTarefa.Alta]: 'arrow_upward',
      [PrioridadeTarefa.Critica]: 'priority_high',
    };
    return icones[p] || 'drag_handle';
  }

  statusIcone(status: StatusTarefa): string {
    const icones: Record<number, string> = {
      [StatusTarefa.Backlog]: 'circle',
      [StatusTarefa.Fazer]: 'radio_button_unchecked',
      [StatusTarefa.Andamento]: 'autorenew',
      [StatusTarefa.Revisao]: 'visibility',
      [StatusTarefa.Feito]: 'check_circle',
      [StatusTarefa.Cancelado]: 'cancel',
    };
    return icones[status] || 'circle';
  }

  statusLabel(status: StatusTarefa): string {
    return TITULOS_STATUS[status] || '';
  }

  isConcluida(tarefa: Tarefa): boolean {
    return tarefa.status === StatusTarefa.Feito;
  }

  temMeuDia(tarefa: Tarefa): boolean {
    return this.meuDiaService.tem(tarefa.id);
  }

  souResponsavel(tarefa: Tarefa): boolean {
    const uid = this.auth.usuario()?.id;
    return uid != null && tarefa.responsaveis.some(r => r.id === uid);
  }

  temNotificacaoNaoLida(tarefa: Tarefa): boolean {
    return this.notificacaoService.notificacoes().some(n => !n.lida && n.tarefaId === tarefa.id);
  }

  alternarMeuDia(tarefa: Tarefa): void {
    this.meuDiaService.alternar(tarefa).subscribe({
      error: () => this.snackbar.open('Não foi possível atualizar o Meu dia.', 'OK', { duration: 3000 }),
    });
  }

  dispararConfetti(): void {
    this.confeteParticles = this.gerarConfete();
    this.confettiKey++;
    this.mostrarConfetti = true;

    clearTimeout(this.confettiTimeout);
    this.confettiTimeout = setTimeout(() => {
      this.mostrarConfetti = false;
    }, 2400);
  }

  private gerarConfete(): ConfeteParticle[] {
    const cores = ['#ff8615', '#16a34a', '#3d81f4', '#8b5cf6', '#db2777', '#f59e0b', '#0284c7'];
    const particulas: ConfeteParticle[] = [];

    for (let i = 0; i < 70; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const raio = 40 + Math.random() * 220;

      particulas.push({
        left: (50 + (Math.random() * 20 - 10)).toFixed(2) + '%',
        delay: (Math.random() * 0.5).toFixed(2) + 's',
        cor: cores[Math.floor(Math.random() * cores.length)],
        tamanho: (6 + Math.random() * 7).toFixed(1) + 'px',
        duracao: (1.4 + Math.random() * 0.9).toFixed(2) + 's',
        rotacao: (Math.random() * 720 - 360).toFixed(0) + 'deg',
        tx: (Math.cos(angulo) * raio).toFixed(0) + 'px',
        ty: (Math.sin(angulo) * raio * 0.8 + 120).toFixed(0) + 'px',
      });
    }

    return particulas;
  }

  alterarStatus(tarefa: Tarefa, status: StatusTarefa) {
    if (tarefa.status === status) return;
    const anterior = tarefa.status;
    tarefa.status = status;
    this.aplicarFiltros();
    this.cdr.detectChanges();

    if (status === StatusTarefa.Feito) {
      this.dispararConfetti();
    }

    this.tarefaService.mover({ id: tarefa.id, status, ordem: tarefa.ordem, usuarioId: this.auth.usuario()?.id }).subscribe({
      error: () => {
        tarefa.status = anterior;
        this.aplicarFiltros();
        this.cdr.detectChanges();
      },
    });
  }

  voltar() { this.router.navigate(['/projetos']); }

  abrirConfiguracoes() {
    if (this.projeto) {
      this.router.navigate(['/projetos', this.projeto.id, 'configuracoes']);
    }
  }

  toggleMenuAcoes(event: Event, tarefa: Tarefa) {
    event.stopPropagation();
    this.prioridadeMenu = null;
    this.statusMenu = null;
    if (this.tarefaMenu?.id === tarefa.id) {
      this.tarefaMenu = null;
      return;
    }
    this.tarefaMenu = tarefa;
    const btn = (event.target as HTMLElement).closest('button')!;
    const rect = btn.getBoundingClientRect();
    const largura = 150;
    const leftAberto = rect.right + 8;
    const left = leftAberto + largura > window.innerWidth - 8 ? rect.left - largura - 8 : leftAberto;
    this.menuPos = { top: rect.top, left };
  }

  @HostListener('document:click', ['$event'])
  fecharMenuAcoes(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('.card-menu-btn') || target.closest('.lista-menu-btn') || target.closest('.acao-dropdown')) return;
    this.tarefaMenu = null;
    if (target.closest('.tarefa-prio-icon') || target.closest('.lista-prio') || target.closest('.prioridade-dropdown')) return;
    this.prioridadeMenu = null;
    if (target.closest('.lista-status') || target.closest('.status-dropdown')) return;
    this.statusMenu = null;
    if (target.closest('.th-menu-btn') || target.closest('.sort-dropdown')) return;
    this.sortMenuColuna = null;
  }

  togglePrioridadeMenu(event: Event, tarefa: Tarefa) {
    event.stopPropagation();
    this.tarefaMenu = null;
    this.statusMenu = null;
    if (this.prioridadeMenu?.id === tarefa.id) {
      this.prioridadeMenu = null;
      return;
    }
    this.prioridadeMenu = tarefa;
    const el = (event.target as HTMLElement).closest('.card-prio-btn, .lista-prio') ?? (event.target as HTMLElement);
    const rect = el.getBoundingClientRect();
    this.prioridadeMenuPos = { top: rect.bottom + 6, left: rect.left - 90 };
  }

  toggleStatusMenu(event: Event, tarefa: Tarefa) {
    event.stopPropagation();
    this.tarefaMenu = null;
    this.prioridadeMenu = null;
    if (this.statusMenu?.id === tarefa.id) {
      this.statusMenu = null;
      return;
    }
    this.statusMenu = tarefa;
    const el = (event.target as HTMLElement).closest('.lista-status') ?? (event.target as HTMLElement);
    const rect = el.getBoundingClientRect();
    this.statusMenuPos = { top: rect.bottom + 6, left: rect.left - 90 };
  }

  alterarPrioridade(tarefa: Tarefa, nova: PrioridadeTarefa) {
    if (tarefa.prioridade === nova) return;

    const anterior = tarefa.prioridade;
    tarefa.prioridade = nova;
    this.cdr.detectChanges();

    const dto: TarefaSave = {
      titulo: tarefa.titulo,
      descricao: tarefa.descricao,
      status: tarefa.status,
      prioridade: nova,
      tipo: tarefa.tipo,
      projetoId: tarefa.projetoId,
      sprintId: tarefa.sprintId,
      responsavelIds: tarefa.responsaveis.map(r => r.id),
      criadorId: tarefa.criadorId,
      atorId: this.auth.usuario()?.id,
      colegioId: tarefa.colegioId,
      colegioNome: tarefa.colegioNome,
      contatoNome: tarefa.contatoNome,
      dataEntrega: tarefa.dataEntrega,
    };

    this.tarefaService.atualizar(tarefa.id, dto).subscribe({
      next: () => {
        this.cdr.detectChanges();
        this.meuDiaService.recarregar();
      },
      error: () => {
        tarefa.prioridade = anterior;
        this.cdr.detectChanges();
      },
    });
  }

  dataEntregaLocal(tarefa: Tarefa): string {
    return toDateTimeLocal(tarefa.dataEntrega);
  }

  private montarDto(tarefa: Tarefa): TarefaSave {
    return {
      titulo: tarefa.titulo,
      descricao: tarefa.descricao,
      status: tarefa.status,
      prioridade: tarefa.prioridade,
      tipo: tarefa.tipo,
      projetoId: tarefa.projetoId,
      sprintId: tarefa.sprintId,
      responsavelIds: tarefa.responsaveis.map(r => r.id),
      criadorId: tarefa.criadorId,
      atorId: this.auth.usuario()?.id,
      colegioId: tarefa.colegioId,
      colegioNome: tarefa.colegioNome,
      contatoNome: tarefa.contatoNome,
      dataEntrega: tarefa.dataEntrega,
    };
  }

  soltarNoDia(event: CdkDragDrop<Tarefa[]>, dia: Date) {
    if (event.previousContainer === event.container) return;
    const tarefa = event.item.data as Tarefa;
    if (!tarefa || tarefa.criando) return;

    const horaInicial = tarefa.dataEntrega ? toDateTimeLocal(tarefa.dataEntrega).slice(11, 16) : undefined;

    const dialogRef = this.dialog.open(DefinirHorarioDialogComponent, {
      width: '360px',
      data: { data: dia, titulo: tarefa.titulo, horaInicial },
    });

    dialogRef.afterClosed().subscribe((hora: string | null) => {
      if (!hora) return;
      const pad = (n: number) => String(n).padStart(2, '0');
      const local = `${dia.getFullYear()}-${pad(dia.getMonth() + 1)}-${pad(dia.getDate())}T${hora}`;
      const iso = toUtcIso(local);

      const dto: TarefaSave = { ...this.montarDto(tarefa), dataEntrega: iso ?? undefined };
      this.tarefaService.atualizar(tarefa.id, dto).subscribe({
        next: () => {
          if (this.projeto) this.carregarTarefas(this.projeto.id);
          this.meuDiaService.recarregar();
        },
        error: () => this.snackbar.open('Não foi possível mover a tarefa.', 'OK', { duration: 3000 }),
      });
    });
  }

  soltarNaSemData(event: CdkDragDrop<Tarefa[]>) {
    if (event.previousContainer === event.container) return;
    const tarefa = event.item.data as Tarefa;
    if (!tarefa || tarefa.criando) return;

    const dto: TarefaSave = { ...this.montarDto(tarefa), dataEntrega: undefined };
    this.tarefaService.atualizar(tarefa.id, dto).subscribe({
      next: () => {
        if (this.projeto) this.carregarTarefas(this.projeto.id);
        this.meuDiaService.recarregar();
      },
      error: () => this.snackbar.open('Não foi possível mover a tarefa.', 'OK', { duration: 3000 }),
    });
  }

  alterarDataEntrega(tarefa: Tarefa, event: Event) {
    const input = event.target as HTMLInputElement;
    const iso = toUtcIso(input.value);
    const anterior = tarefa.dataEntrega;
    tarefa.dataEntrega = iso ?? undefined;
    this.cdr.detectChanges();

    const dto: TarefaSave = {
      titulo: tarefa.titulo,
      descricao: tarefa.descricao,
      status: tarefa.status,
      prioridade: tarefa.prioridade,
      tipo: tarefa.tipo,
      projetoId: tarefa.projetoId,
      sprintId: tarefa.sprintId,
      responsavelIds: tarefa.responsaveis.map(r => r.id),
      criadorId: tarefa.criadorId,
      atorId: this.auth.usuario()?.id,
      colegioId: tarefa.colegioId,
      colegioNome: tarefa.colegioNome,
      contatoNome: tarefa.contatoNome,
      dataEntrega: iso ?? undefined,
    };

    this.tarefaService.atualizar(tarefa.id, dto).subscribe({
      next: () => {
        this.cdr.detectChanges();
        this.meuDiaService.recarregar();
      },
      error: () => {
        tarefa.dataEntrega = anterior;
        this.cdr.detectChanges();
      },
    });
  }


  excluirTarefa(id: number) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Excluir tarefa',
        mensagem: 'Esta acao nao pode ser desfeita. A tarefa sera removida permanentemente.',
        textoConfirmacao: 'excluir',
      },
    });

    dialogRef.afterClosed().subscribe(confirmado => {
      if (!confirmado) return;
      this.tarefaService.excluir(id).subscribe({
        next: () => this.carregarTarefas(this.projeto!.id),
        error: err => console.error('Erro ao excluir tarefa:', err),
      });
    });
  }

  duplicarTarefa(tarefa: Tarefa) {
    const dialogRef = this.dialog.open(DuplicarTarefaDialogComponent, {
      width: '480px',
      data: { titulo: `${tarefa.titulo} (cópia)` },
    });

    dialogRef.afterClosed().subscribe(titulo => {
      if (!titulo) return;
      this.tarefaService.duplicar(tarefa.id, titulo).subscribe({
        next: () => {
          this.snackbar.open('Tarefa duplicada.', 'OK', { duration: 3000 });
          if (this.projeto) this.carregarTarefas(this.projeto.id);
        },
        error: () => this.snackbar.open('Não foi possível duplicar a tarefa.', 'OK', { duration: 3000 }),
      });
    });
  }

  copiarLinkTarefa(tarefa: Tarefa) {
    const url = `${window.location.origin}/tarefas/${tarefa.chave}`;
    navigator.clipboard.writeText(url).then(() => {
      this.snackbar.open('Link copiado!', '', { duration: 2000 });
    }).catch(() => {
      this.snackbar.open('Erro ao copiar link', '', { duration: 2000 });
    });
  }

  abrirConvidar() {
    if (!this.projeto) return;
    const dialogRef = this.dialog.open(ProjetoMembroDialogComponent, {
      width: '520px',
      data: { projetoId: this.projeto.id, projetoNome: this.projeto.nome, membros: [...(this.projeto.membros ?? []), ...(this.projeto.convites ?? [])] },
    });

    dialogRef.afterClosed().subscribe(resultado => {
      const ids = resultado?.usuarioIds as number[] | undefined;
      if (!ids?.length) return;
      this.projetoService.convidarMembros(this.projeto!.id, ids).subscribe({
        next: r => {
          this.snackbar.open(`${r.convidados} convite(s) enviado(s).`, 'OK', { duration: 3000 });
          this.projetoService.obter(this.projeto!.id).subscribe(p => this.projeto = p);
        },
        error: err => console.error('Erro ao convidar:', err),
      });
    });
  }

  abrirNovaTarefa(status: StatusTarefa) {
    if (!this.projeto || !this.auth.usuario()) return;
    const dialogRef = this.dialog.open(GlobalTaskDialogComponent, {
      width: '640px',
      data: {
        criadorId: this.auth.usuario()!.id,
        projetoId: this.projeto.id,
        status,
        projeto: this.projeto,
        colunas: this.quadrosConfig,
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;

      const tempId = -Date.now();
      const tarefaTemp: Tarefa = {
        id: tempId,
        titulo: result.titulo,
        descricao: result.descricao,
        status: result.status,
        prioridade: result.prioridade,
        tipo: result.tipo,
        ordem: 9999,
        projetoId: result.projetoId,
        projetoNome: this.projeto!.nome,
        responsaveis: [],
        criadorId: result.criadorId,
        criadorNome: this.auth.usuario()?.nome || '',
        colegioId: result.colegioId,
        colegioNome: result.colegioNome,
        dataCriacao: new Date().toISOString(),
        quantidadeComentarios: 0,
        criando: true,
      };

      this.todasTarefas = [...this.todasTarefas, tarefaTemp];
      this.aplicarFiltros();
      this.cdr.detectChanges();

      this.ignorarProximaCriacao = true;
      this.tarefaService.criar(result).subscribe({
        next: (criada) => {
          this.meuDiaService.recarregar();
          // substitui o placeholder pela tarefa real retornada da API
          this.tarefaService.obter(criada.id).subscribe({
            next: (tarefaCompleta) => {
              this.todasTarefas = this.todasTarefas.map(t => t.id === tempId ? tarefaCompleta : t);
              this.aplicarFiltros();
              this.cdr.detectChanges();
            },
            error: () => {
              this.todasTarefas = this.todasTarefas.filter(t => t.id !== tempId);
              this.aplicarFiltros();
              this.cdr.detectChanges();
            },
          });
        },
        error: () => {
          this.todasTarefas = this.todasTarefas.filter(t => t.id !== tempId);
          this.aplicarFiltros();
          this.cdr.detectChanges();
        },
      });
    });
  }

  abrirTarefa(tarefa: Tarefa) {
    this.notificacaoService.marcarTarefaLida(tarefa.id);

    const membros = this.projeto?.membros || [];
    const dialogRef = this.dialog.open(TarefaDetalheModalComponent, {
      width: '1280px',
      maxWidth: '95vw',
      disableClose: true,
      data: { tarefa, membros },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const dto: TarefaSave = {
          titulo: result.titulo,
          descricao: result.descricao,
          status: result.status,
          prioridade: result.prioridade,
          tipo: result.tipo,
          projetoId: this.projeto!.id,
          responsavelIds: result.responsavelIds || [],
          criadorId: tarefa.criadorId,
          atorId: this.auth.usuario()?.id,
          colegioId: result.colegioId ?? null,
          colegioNome: result.colegioNome ?? null,
          contatoNome: result.contatoNome ?? null,
          dataEntrega: result.dataEntrega ?? null,
        };
        this.tarefaService.atualizar(tarefa.id, dto).subscribe({
          next: () => {
            // a data de entrega pode ter mudado, o que altera o Meu dia
            this.meuDiaService.recarregar();
            // busca só a tarefa atualizada, sem recarregar o projeto inteiro
            this.tarefaService.obter(tarefa.id).subscribe({
              next: (atualizada) => {
                this.todasTarefas = this.todasTarefas.map(t => t.id === tarefa.id ? atualizada : t);
                this.aplicarFiltros();
                this.cdr.detectChanges();
              },
              error: () => this.carregarTarefas(this.projeto!.id),
            });
          },
          error: err => console.error('Erro ao salvar tarefa:', err),
        });
      }
    });
  }
}
