import { Component, OnInit, OnDestroy, ViewChild, signal, HostListener, ElementRef } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatSidenavModule, MatSidenav } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatBadgeModule } from '@angular/material/badge';
import { CommonModule, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, switchMap, Subscription, of, EMPTY, tap, finalize } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { AuthUrlPipe } from '../core/auth-url';
import { ThemeService } from '../core/services/theme.service';
import { NotificacaoService, Notificacao, FILTROS_NOTIFICACAO } from '../core/services/notificacao.service';
import { ChatService } from '../core/services/chat.service';
import { CallService } from '../core/services/call.service';
import { MeuDiaService } from '../core/services/meu-dia.service';
import { ParaVoceComentariosService } from '../core/services/para-voce-comentarios.service';
import { ProjetoService } from '../features/projetos/projeto.service';
import { QuadroConfiguracaoService } from '../features/projetos/quadro-configuracao.service';
import { TarefaService } from '../features/tarefas/tarefa.service';
import { ClienteApiService } from '../features/clientes/cliente-api.service';
import { Cliente } from '../features/clientes/clientes-data';
import { ProjetoDialogComponent } from '../features/projetos/projeto-dialog';
import { GlobalTaskDialogComponent } from '../shared/global-task-dialog';
import { AtalhosDialogComponent } from '../shared/atalhos-dialog';
import { NovidadesDialogComponent } from '../shared/novidades-dialog';
import { TarefaDetalheModalComponent } from '../features/projetos/tarefa-detalhe-modal';
import { normalizarTexto } from '../core/utils/texto.util';
import { ChatPanelComponent } from './chat-panel';
import { CallModalComponent } from './call-modal';
import { Projeto, ProjetoSave, Tarefa, StatusTarefa, TarefaSave, QuadroConfiguracao } from '../core/models';

const STATUS_LABEL: Record<number, string> = {
  [StatusTarefa.Backlog]: 'Backlog',
  [StatusTarefa.Fazer]: 'A Fazer',
  [StatusTarefa.Andamento]: 'Em Andamento',
  [StatusTarefa.Revisao]: 'Revisao',
  [StatusTarefa.Feito]: 'Concluido',
  [StatusTarefa.Cancelado]: 'Cancelado',
};

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatToolbarModule,
    MatMenuModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatBadgeModule,
    ReactiveFormsModule,
    DatePipe,
    AuthUrlPipe,
    ChatPanelComponent,
    CallModalComponent,
    AtalhosDialogComponent,
  ],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.scss',
})
export class AppLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('sidenav') sidenav!: MatSidenav;
  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;
  projetos: Projeto[] = [];
  sidebarOpen = signal(true);
  sidebarPinned = signal(true);
  projetosExpandido = signal(true);

  mostrarNotificacoes = signal(false);
  chatAberto = signal(false);
  menuNotificacaoId = signal<number | null>(null);

  readonly filtrosNotificacao = FILTROS_NOTIFICACAO;

  get notificacoesFiltradas(): Notificacao[] {
    return this.notificacaoService.notificacoesFiltradas;
  }

  get naoLidasCount(): number {
    return this.notificacaoService.naoLidasCount;
  }

  get gruposNotificacoes(): { rotulo: string; itens: Notificacao[] }[] {
    const inicioHoje = new Date();
    inicioHoje.setHours(0, 0, 0, 0);

    const inicioOntem = new Date(inicioHoje);
    inicioOntem.setDate(inicioOntem.getDate() - 1);

    const inicioSemana = new Date(inicioHoje);
    inicioSemana.setDate(inicioSemana.getDate() - 6);

    const hoje: Notificacao[] = [];
    const ontem: Notificacao[] = [];
    const semana: Notificacao[] = [];
    const anteriores: Notificacao[] = [];

    for (const n of this.notificacoesFiltradas) {
      const dia = new Date(n.data);
      dia.setHours(0, 0, 0, 0);

      if (dia >= inicioHoje) hoje.push(n);
      else if (dia >= inicioOntem) ontem.push(n);
      else if (dia >= inicioSemana) semana.push(n);
      else anteriores.push(n);
    }

    return [
      { rotulo: 'Hoje', itens: hoje },
      { rotulo: 'Ontem', itens: ontem },
      { rotulo: 'Esta semana', itens: semana },
      { rotulo: 'Anteriores', itens: anteriores },
    ].filter(g => g.itens.length > 0);
  }

  iconeNotificacao(tipo: string): string {
    switch (tipo) {
      case 'atendimento': return 'headset_mic';
      case 'financeiro': return 'payments';
      case 'diario': return 'menu_book';
      case 'tarefa': return 'task_alt';
      case 'mencao': return 'chat';
      case 'comentario': return 'forum';
      case 'atribuicao': return 'person_add';
      case 'prazo': return 'event';
      case 'convite': return 'group_add';
      case 'retorno': return 'event_repeat';
      default: return 'settings';
    }
  }

  chaveNotificacao(n: Notificacao): string | null {
    if (!n.link || !n.link.startsWith('/tarefas/')) return null;
    return n.link.split('/').filter(Boolean).pop() ?? null;
  }

  rotuloDataNotificacao(data: Date): string {
    const agora = new Date();
    const diffMin = Math.floor((agora.getTime() - data.getTime()) / 60000);
    if (diffMin < 1) return 'Agora';
    if (diffMin < 60) return `Há ${diffMin} min`;

    const inicioHoje = new Date();
    inicioHoje.setHours(0, 0, 0, 0);

    const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    if (data >= inicioHoje) {
      const horas = Math.floor(diffMin / 60);
      return `Há ${horas} h`;
    }

    const inicioOntem = new Date(inicioHoje);
    inicioOntem.setDate(inicioOntem.getDate() - 1);
    if (data >= inicioOntem) return `Ontem, às ${hora}`;

    const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    return data.getFullYear() === agora.getFullYear()
      ? `${dia}, ${hora}`
      : data.toLocaleDateString('pt-BR');
  }

  naoLidasPorProjeto(projetoId: number): number {
    return this.notificacaoService.notificacoes().filter(n => !n.lida && n.projetoId === projetoId).length;
  }

  iniciaisProjeto(nome: string): string {
    const palavras = nome.trim().split(/\s+/).filter(Boolean);
    if (palavras.length > 1) {
      return `${palavras[0][0]}${palavras[1][0]}`.toUpperCase();
    }
    return (palavras[0] || '?').slice(0, 2).toUpperCase();
  }

  searchControl = new FormControl('');
  resultados: Tarefa[] = [];
  mostrarDropdown = false;
  clicouDentro = false;
  carregando = false;
  hoveredTarefa: Tarefa | null = null;
  private searchSub!: Subscription;
  private paraVocePoll?: ReturnType<typeof setInterval>;
  private searchColegiosSub!: Subscription;
  private ultimoTermoApi = '';

  colegios: Cliente[] = [];
  colegiosFiltrados: Cliente[] = [];

  filtroProjetos = new Set<number>();
  filtroPeriodo = 'todos';
  filtroResponsavel = new Set<number>();
  filtroCategoria = new Set<number>();
  filtroStatus = new Set<number>();
  relatadasPorMim = false;

  readonly periodoOptions = [
    { value: 'todos', label: 'A qualquer momento' },
    { value: 'hoje', label: 'Hoje' },
    { value: 'ontem', label: 'Ontem' },
    { value: '7dias', label: 'Ultimos 7 dias' },
  ];

  readonly statusEntries: [number, string][] = [
    [StatusTarefa.Backlog, 'Backlog'],
    [StatusTarefa.Fazer, 'A Fazer'],
    [StatusTarefa.Andamento, 'Em Andamento'],
    [StatusTarefa.Revisao, 'Revisao'],
    [StatusTarefa.Feito, 'Concluido'],
    [StatusTarefa.Cancelado, 'Cancelado'],
  ];

  get termoBusca(): string {
    return (this.searchControl.value ?? '').trim();
  }

  get filtroCount(): number {
    let c = this.filtroProjetos.size + this.filtroResponsavel.size + this.filtroCategoria.size + this.filtroStatus.size;
    if (this.filtroPeriodo !== 'todos') c++;
    if (this.relatadasPorMim) c++;
    return c;
  }

  get temResultados(): boolean {
    return this.resultadosFiltrados.length > 0 || this.colegiosFiltrados.length > 0;
  }

  get resultadosFiltrados(): Tarefa[] {
    let r = this.resultados;
    if (this.filtroProjetos.size > 0) r = r.filter(t => this.filtroProjetos.has(t.projetoId));
    if (this.filtroPeriodo !== 'todos') r = r.filter(t => this.filtrarPorPeriodo(t));
    if (this.filtroResponsavel.size > 0) r = r.filter(t => t.responsaveis.some(rp => this.filtroResponsavel.has(rp.id)));
    if (this.filtroCategoria.size > 0) r = r.filter(t => this.filtroCategoria.has(t.tipo));
    if (this.filtroStatus.size > 0) r = r.filter(t => this.filtroStatus.has(t.status));
    if (this.relatadasPorMim) {
      const meuId = this.auth.usuario()?.id;
      if (meuId) r = r.filter(t => t.criadorId === meuId);
    }
    return r;
  }

  get projetosUnicos(): { id: number; nome: string }[] {
    const map = new Map<number, string>();
    for (const t of this.resultados) {
      if (!map.has(t.projetoId)) map.set(t.projetoId, t.projetoNome);
    }
    return Array.from(map, ([id, nome]) => ({ id, nome }));
  }

  get responsaveisUnicos(): { id: number; nome: string }[] {
    const map = new Map<number, string>();
    for (const t of this.resultados) {
      for (const r of t.responsaveis) {
        if (!map.has(r.id)) map.set(r.id, r.nome);
      }
    }
    return Array.from(map, ([id, nome]) => ({ id, nome }));
  }

  private filtrarPorPeriodo(t: Tarefa): boolean {
    const hoje = new Date();
    const data = new Date(t.dataAtualizacao || t.dataCriacao);
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

    switch (this.filtroPeriodo) {
      case 'hoje': return data >= inicioHoje;
      case 'ontem': {
        const inicioOntem = new Date(inicioHoje.getTime() - 86400000);
        return data >= inicioOntem && data < inicioHoje;
      }
      case '7dias': return data >= new Date(inicioHoje.getTime() - 7 * 86400000);
      default: return true;
    }
  }

  toggleFiltro(tipo: 'projetos' | 'responsavel' | 'categoria' | 'status', valor: number) {
    const map: Record<string, Set<number>> = {
      projetos: this.filtroProjetos,
      responsavel: this.filtroResponsavel,
      categoria: this.filtroCategoria,
      status: this.filtroStatus,
    };
    const set = map[tipo];
    set.has(valor) ? set.delete(valor) : set.add(valor);
  }

  limparFiltros() {
    this.filtroProjetos.clear();
    this.filtroPeriodo = 'todos';
    this.filtroResponsavel.clear();
    this.filtroCategoria.clear();
    this.filtroStatus.clear();
    this.relatadasPorMim = false;
  }

  limparBuscaEFiltros() {
    this.limparFiltros();
    this.resultados = [];
    this.colegiosFiltrados = [];
    this.ultimoTermoApi = '';
    this.carregando = false;
    // sem emitEvent: o valueChanges reabriria o dropdown 150ms depois
    this.searchControl.setValue('', { emitEvent: false });
    this.mostrarDropdown = false;
  }

  constructor(
    public auth: AuthService,
    public theme: ThemeService,
    public notificacaoService: NotificacaoService,
    public chatService: ChatService,
    public callService: CallService,
    public meuDiaService: MeuDiaService,
    public paraVoceComentarios: ParaVoceComentariosService,
    private projetoService: ProjetoService,
    private quadroService: QuadroConfiguracaoService,
    private tarefaService: TarefaService,
    private clienteApiService: ClienteApiService,
    private dialog: MatDialog,
    private router: Router,
  ) {}

  ngOnInit() {
    this.mostrarNovidadesSeNecessario();
    this.carregarProjetos();
    this.carregarColegios();
    this.notificacaoService.inicializar();
    this.chatService.inicializar();
    this.callService.inicializar();
    this.meuDiaService.inicializar();
    this.paraVoceComentarios.recarregar();
    this.paraVocePoll = setInterval(() => this.paraVoceComentarios.recarregar(), 5000);

    this.searchSub = this.searchControl.valueChanges.pipe(
      debounceTime(150),
      distinctUntilChanged(),
      tap(() => {
        this.mostrarDropdown = true;
        const termo = (this.searchControl.value ?? '').trim();
        if (termo.length >= 2) this.carregando = true;
      }),
      switchMap(valor => {
        const termo = (valor ?? '').trim();
        if (termo.length < 2) {
          this.resultados = [];
          this.ultimoTermoApi = '';
          return of([]);
        }

        if (this.resultados.length > 0 && normalizarTexto(termo).startsWith(normalizarTexto(this.ultimoTermoApi))) {
          const q = normalizarTexto(termo);
          const r = this.resultados.filter(t =>
            normalizarTexto(t.titulo).includes(q) ||
            normalizarTexto(t.descricao ?? '').includes(q) ||
            normalizarTexto(t.chave ?? '').includes(q)
          );
          return of(r);
        }

        const usuarioId = this.auth.usuario()?.id;
        if (!usuarioId) return of([]);
        this.ultimoTermoApi = termo;
        return this.tarefaService.buscar(termo);
      }),
      finalize(() => this.carregando = false),
    ).subscribe(tarefas => {
      this.resultados = tarefas;
      this.carregando = false;
    });

    this.searchColegiosSub = this.searchControl.valueChanges.pipe(
      debounceTime(150),
      distinctUntilChanged(),
    ).subscribe(valor => this.filtrarColegios((valor ?? '').trim()));
  }

  private mostrarNovidadesSeNecessario() {
    const versao = '2026-12-04a';
    const chave = 'tesisflow_novidades_vistas';
    try {
      if (localStorage.getItem(chave) === versao) return;
    } catch { return; }
    setTimeout(() => {
      this.dialog.open(NovidadesDialogComponent, { width: '560px', maxWidth: '95vw', data: { versao } });
    }, 800);
  }

  ngOnDestroy() {
    this.searchSub?.unsubscribe();
    this.searchColegiosSub?.unsubscribe();
    if (this.paraVocePoll) clearInterval(this.paraVocePoll);
  }

  onInputFocus() {
    this.mostrarDropdown = true;
  }

  onInputBlur() {
    setTimeout(() => {
      if (!this.clicouDentro) {
        this.mostrarDropdown = false;
      }
    }, 150);
  }

  @HostListener('document:mousedown', ['$event'])
  onMouseDownGlobal(event: MouseEvent) {
    const target = event.target as HTMLElement;
    this.clicouDentro = !!target.closest('.toolbar-search');
  }

  @HostListener('document:click', ['$event'])
  onClickFora(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('.toolbar-search')) return;
    this.mostrarDropdown = false;
  }

  private isDigitando(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (!target) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return false;
  }

  @HostListener('document:keydown', ['$event'])
  onAtalhoGlobal(event: KeyboardEvent) {
    if (!this.auth.logado()) return;
    // Ignora Ctrl/Cmd (reservados do navegador/SO). Alt e tratado abaixo.
    if (event.ctrlKey || event.metaKey) return;

    const dialogAberto = this.dialog.openDialogs.length > 0;
    if (dialogAberto && event.key !== 'Escape') return;

    // Escape: fecha dropdown/notificacoes
    if (event.key === 'Escape') {
      this.mostrarDropdown = false;
      this.mostrarNotificacoes.set(false);
      return;
    }

    const digitando = this.isDigitando(event);

    // Alt + tecla: atalhos de navegacao/acao (nao conflitam com o navegador)
    if (event.altKey) {
      if (digitando) return;
      const k = event.key.toLowerCase();
      const mapaAlt: Record<string, string> = {
        h: '/dashboard',
        m: '/meu-dia',
        p: '/projetos',
        c: '/crm',
        e: '/clientes',
      };
      if (k === 'n') {
        event.preventDefault();
        this.abrirGlobalTaskDialog();
        return;
      }
      if (mapaAlt[k]) {
        event.preventDefault();
        this.router.navigateByUrl(mapaAlt[k]);
        return;
      }
      if (k === 'k' || k === '/') {
        event.preventDefault();
        const el = this.searchInputRef?.nativeElement;
        if (el) { el.focus(); el.select(); }
        return;
      }
      if (event.key === '?' ) {
        event.preventDefault();
        this.abrirAtalhos();
        return;
      }
      return;
    }

    // '?' abre ajuda (shift+/)
    if (event.key === '?' && !digitando) {
      event.preventDefault();
      this.abrirAtalhos();
      return;
    }

    // '/' foca busca
    if (event.key === '/' && !digitando) {
      event.preventDefault();
      const el = this.searchInputRef?.nativeElement;
      if (el) { el.focus(); el.select(); }
      return;
    }

    if (digitando) return;

    // 'n' cria tarefa
    if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      this.abrirGlobalTaskDialog();
      return;
    }
  }

  fecharDropdown() {
    setTimeout(() => this.mostrarDropdown = false, 150);
  }

  selecionarResultado(tarefa: Tarefa) {
    this.mostrarDropdown = false;
    this.resultados = [];
    this.limparFiltros();
    this.searchControl.setValue('', { emitEvent: false });

    const dialogRef = this.dialog.open(TarefaDetalheModalComponent, {
      width: '1280px',
      maxWidth: '95vw',
      disableClose: true,
      data: { tarefa, membros: [] },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
      const dto: TarefaSave = {
        titulo: result.titulo,
        descricao: result.descricao,
        status: result.status,
        prioridade: result.prioridade,
        tipo: result.tipo,
        projetoId: tarefa.projetoId,
        responsavelIds: result.responsavelIds || [],
        criadorId: tarefa.criadorId,
        atorId: this.auth.usuario()?.id,
        contatoNome: result.contatoNome ?? null,
        dataEntrega: result.dataEntrega ?? null,
      };
      this.tarefaService.atualizar(tarefa.id, dto).subscribe({
        next: () => this.meuDiaService.recarregar(),
        error: err => console.error('Erro ao salvar:', err),
      });
    });
  }

  statusLabel(status: StatusTarefa): string {
    return STATUS_LABEL[status] || '';
  }

  selecionarColegio(colegio: Cliente) {
    this.mostrarDropdown = false;
    this.resultados = [];
    this.colegiosFiltrados = [];
    this.limparFiltros();
    this.searchControl.setValue('', { emitEvent: false });
    this.router.navigate(['/clientes', colegio.id]);
  }

  carregarProjetos() {
    this.projetoService.listar().subscribe(p => this.projetos = p);
  }

  carregarColegios() {
    this.clienteApiService.listarAtivos().subscribe({
      next: clientes => this.colegios = clientes,
      error: () => this.colegios = [],
    });
  }

  filtrarColegios(termo: string) {
    const buscaNormalizada = normalizarTexto(termo);
    const q = buscaNormalizada;
    if (q.length < 2) {
      this.colegiosFiltrados = [];
      return;
    }
    this.colegiosFiltrados = this.colegios.filter(c =>
      normalizarTexto(c.nome || '').includes(q) ||
      normalizarTexto(c.apelido || '').includes(q) ||
      normalizarTexto(c.contato || '').includes(q) ||
      normalizarTexto(c.telefone || '').includes(q) ||
      normalizarTexto(c.cidade || '').includes(q)
    );
  }

  toggleSidebar() {
    this.sidebarPinned.update(v => !v);
    this.sidebarOpen.set(this.sidebarPinned());
  }

  onHoverZoneEnter() {
    if (!this.sidebarPinned()) {
      this.sidebarOpen.set(true);
    }
  }

  onSidebarLeave() {
    if (!this.sidebarPinned()) {
      this.sidebarOpen.set(false);
    }
  }

  toggleProjetos() {
    this.projetosExpandido.update(v => !v);
  }

  toggleNotificacoes() {
    this.menuNotificacaoId.set(null);
    this.mostrarNotificacoes.update(v => !v);
  }

  abrirMenuNotificacao(event: Event, notif: Notificacao): void {
    event.stopPropagation();
    this.menuNotificacaoId.update(id => id === notif.id ? null : notif.id);
  }

  navegarNotificacao(notif: Notificacao) {
    this.menuNotificacaoId.set(null);
    if (notif.link) {
      this.mostrarNotificacoes.set(false);
      this.router.navigateByUrl(notif.link);
    }
  }

  aceitarConvite(notif: Notificacao) {
    if (notif.projetoId == null || notif.targetUserId == null) return;
    this.projetoService.aceitarConvite(notif.projetoId, notif.targetUserId).subscribe({
      next: () => {
        this.notificacaoService.alternarLida(notif.id);
        this.carregarProjetos();
      },
      error: () => console.error('Erro ao aceitar convite'),
    });
  }

  recusarConvite(notif: Notificacao) {
    if (notif.projetoId == null || notif.targetUserId == null) return;
    this.projetoService.recusarConvite(notif.projetoId, notif.targetUserId).subscribe({
      next: () => this.notificacaoService.alternarLida(notif.id),
      error: () => console.error('Erro ao recusar convite'),
    });
  }

  @HostListener('document:click', ['$event'])
  fecharNotificacoes(event: MouseEvent) {
    if (this.menuNotificacaoId() !== null) {
      const alvo = event.target as HTMLElement;
      if (!alvo.closest('.notificacao-item-menu') && !alvo.closest('.notificacao-item-menu-btn')) {
        this.menuNotificacaoId.set(null);
      }
    }

    if (this.mostrarNotificacoes()) {
      const target = event.target as HTMLElement;
      if (target.closest('.notificacao-btn') || target.closest('.notificacao-panel')) return;
      this.mostrarNotificacoes.set(false);
    }
  }

  abrirAtalhos() {
    this.dialog.open(AtalhosDialogComponent, { width: '420px', maxWidth: '95vw' });
  }

  abrirConfiguracoes() {
    this.router.navigate(['/configuracoes']);
  }

  abrirGlobalTaskDialog() {
    const projetoMatch = this.router.url.match(/^\/projetos\/(\d+)\/kanban/);
    const projetoId = projetoMatch ? Number(projetoMatch[1]) : undefined;
    const projeto = projetoId ? this.projetos.find(p => p.id === projetoId) : undefined;
    const colegioMatch = this.router.url.match(/^\/clientes\/(\d+)/);
    const colegio = colegioMatch ? this.colegios.find(c => c.id === Number(colegioMatch[1])) : undefined;

    const abrir = (colunas?: QuadroConfiguracao[]) => {
      const dialogRef = this.dialog.open(GlobalTaskDialogComponent, {
        width: '640px',
        data: {
          criadorId: this.auth.usuario()!.id,
          projetoId,
          projeto,
          colunas,
          colegio: colegio ? { id: colegio.id, nome: colegio.nome } : null,
        },
      });

      dialogRef.afterClosed().subscribe(result => {
        if (!result) return;

        this.tarefaService.criar(result).subscribe({
          next: tarefa => {
            const estavaNoMeuDia = this.router.url.startsWith('/meu-dia');
            const usuarioId = this.auth.usuario()?.id;
            // tarefas com entrega hoje entram no Meu dia sozinhas, sem precisar alternar
            const venceHoje = !!result.dataEntrega && new Date(result.dataEntrega).toDateString() === new Date().toDateString();

            if (estavaNoMeuDia && usuarioId && !venceHoje) {
              this.tarefaService.alternarMeuDia(tarefa.id, usuarioId).subscribe({
                next: () => this.meuDiaService.recarregar(),
                error: () => this.meuDiaService.recarregar(),
              });
            } else {
              this.meuDiaService.recarregar();
            }

            // Já no kanban do projeto: o proprio kanban recebe tarefaCriada$ e insere o card.
            const jaNoKanban = !!result.projetoId && this.router.url.startsWith(`/projetos/${result.projetoId}/kanban`);
            if (!estavaNoMeuDia && !jaNoKanban) this.router.navigate(['/projetos', result.projetoId, 'kanban']);
          },
          error: err => console.error('Erro ao criar tarefa:', err),
        });
      });
    };

    // Sem as colunas do projeto o dialogo cai no status padrao e o card pode nascer na coluna errada.
    if (projetoId) {
      this.quadroService.listarPorProjeto(projetoId).subscribe({
        next: colunas => abrir(colunas),
        error: () => abrir(),
      });
    } else {
      abrir();
    }
  }

  abrirNovoProjeto() {
    const dialogRef = this.dialog.open(ProjetoDialogComponent, {
      width: '580px',
      data: { liderId: this.auth.usuario()!.id },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const { quadros, ...projetoData } = result;
        this.projetoService.criar(projetoData as ProjetoSave).subscribe(projeto => {
          if (quadros?.length) {
            this.quadroService.criarParaProjeto(projeto.id, quadros).subscribe(() => this.carregarProjetos());
          } else {
            this.carregarProjetos();
          }
        });
      }
    });
  }
}
