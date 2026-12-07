import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { DatePipe } from '@angular/common';
import { forkJoin, Subscription } from 'rxjs';
import { comToken, tokenizarHtml } from '../../core/auth-url';
import { ChatLightboxDialogComponent } from '../../shared/chat-lightbox-dialog';
import { TarefaService } from '../tarefas/tarefa.service';
import { NotificacaoService } from '../../core/services/notificacao.service';
import { AuthService } from '../../core/services/auth.service';
import { AuthUrlPipe } from '../../core/auth-url';
import { UsuarioService } from '../../core/services/usuario.service';
import { MeuDiaService } from '../../core/services/meu-dia.service';
import { ParaVoceComentariosService } from '../../core/services/para-voce-comentarios.service';
import { MencaoService } from '../../core/services/mencao.service';
import { MencaoDropdownComponent, MembroMencao } from '../../shared/mencao-dropdown';
import { TarefaDetalheModalComponent } from '../projetos/tarefa-detalhe-modal';
import { BannerCropDialogComponent } from './banner-crop-dialog';
import { Tarefa, StatusTarefa, TarefaSave } from '../../core/models';
import { CaixaEntradaContagens, ComentarioCaixa, ComentarioService, FiltroInteracao, FiltroTarefa } from '../tarefas/comentario.service';

interface GrupoProjeto {
  projetoId: number;
  projetoNome: string;
  projetoIcone?: string | null;
  projetoCor?: string | null;
  tarefas: Tarefa[];
}

const STATUS_LABEL: Record<number, string> = {
  [StatusTarefa.Backlog]: 'Backlog',
  [StatusTarefa.Fazer]: 'A Fazer',
  [StatusTarefa.Andamento]: 'Em Andamento',
  [StatusTarefa.Revisao]: 'Revisao',
  [StatusTarefa.Feito]: 'Concluido',
  [StatusTarefa.Cancelado]: 'Cancelado',
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule, MatTooltipModule, MatMenuModule, DatePipe, AuthUrlPipe, FormsModule, MencaoDropdownComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent implements OnInit, OnDestroy {
  tarefasAgrupadas: GrupoProjeto[] = [];
  aba: 'tarefas' | 'comentarios' = 'tarefas';
  carregando = true;
  comentariosRecentes: ComentarioCaixa[] = [];
  filtroInteracao: FiltroInteracao | null = null;
  filtroTarefa: FiltroTarefa | null = null;
  filtroEscolas: Set<string> = new Set();
  filtroResponsaveis: Set<number> = new Set();
  filtroAutores: Set<number> = new Set();
  buscaTexto = '';
  buscaEscola = '';
  buscaResponsavel = '';
  buscaAutor = '';
  opcoesEscolas: string[] = [];
  opcoesResponsaveis: { usuarioId: number; nome: string }[] = [];
  opcoesAutores: { usuarioId: number; nome: string }[] = [];
  contagens: CaixaEntradaContagens = { mencoes: 0, respostas: 0, aguardando: 0, respondidos: 0, naoVisualizados: 0, recentes: 0, comAnexos: 0, total: 0 };
  private comentariosMarcadosComoVistos = false;
  temMaisComentarios = false;
  carregandoComentarios = false;
  carregandoMaisComentarios = false;
  respondendoComentarioId: number | null = null;
  respostaTexto = '';
  respostaHtml = '';
  mencaoTermoResposta = '';
  mostrarMencoesResposta = false;
  mencaoStartResposta = -1;
  enviandoResposta = false;
  private todasTarefas: Tarefa[] = [];
  statusMenu: Tarefa | null = null;
  statusMenuPos = { top: 0, left: 0 };

  carregandoBanner = false;

  @ViewChild('bannerInput') bannerInput!: ElementRef<HTMLInputElement>;
  @ViewChild('banner') bannerEl!: ElementRef<HTMLDivElement>;

  get usuario() {
    return this.auth.usuario();
  }

  readonly statusEntries: [number, string][] = [
    [StatusTarefa.Backlog, 'Backlog'],
    [StatusTarefa.Fazer, 'A Fazer'],
    [StatusTarefa.Andamento, 'Em Andamento'],
    [StatusTarefa.Revisao, 'Revisao'],
    [StatusTarefa.Feito, 'Concluido'],
    [StatusTarefa.Cancelado, 'Cancelado'],
  ];

  constructor(
    private tarefaService: TarefaService,
    private auth: AuthService,
    private usuarioService: UsuarioService,
    public meuDiaService: MeuDiaService,
    private paraVoceComentarios: ParaVoceComentariosService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private snackbar: MatSnackBar,
    private comentarioService: ComentarioService,
    private mencaoService: MencaoService,
    private notificacaoService: NotificacaoService,
  ) {}

  get meuDiaTarefas(): Tarefa[] {
    return this.meuDiaService.tarefas();
  }

  temMeuDia(tarefa: Tarefa): boolean {
    return this.meuDiaService.tem(tarefa.id);
  }

  souResponsavel(tarefa: Tarefa): boolean {
    const uid = this.auth.usuario()?.id;
    return uid != null && tarefa.responsaveis.some(r => r.id === uid);
  }

  alternarMeuDia(tarefa: Tarefa): void {
    this.meuDiaService.alternar(tarefa).subscribe({
      error: () => this.snackbar.open('Não foi possível atualizar o Meu dia.', 'OK', { duration: 3000 }),
    });
  }

  ngOnInit() {
    this.meuDiaService.inicializar();
    this.carregarOpcoesFiltro();
    this.carregar();

    // tarefa criada em qualquer tela (botao "+ Criar") tambem entra no dashboard sem recarregar a pagina
    this.tarefaCriadaSub = this.tarefaService.tarefaCriada$.subscribe(tarefa => {
      if (this.souResponsavel(tarefa)) this.recarregar();
    });

    this.notifSub = this.notificacaoService.novaNotificacao$.subscribe(n => {
      if (n.tipo === 'comentario' || n.tipo === 'mencao') {
        this.recarregarCaixa();
      }
    });
  }

  ngOnDestroy() {
    this.tarefaCriadaSub?.unsubscribe();
    this.notifSub?.unsubscribe();
  }

  private tarefaCriadaSub?: Subscription;
  private notifSub?: Subscription;

  mudarAba(aba: 'tarefas' | 'comentarios'): void {
    this.aba = aba;
    if (aba === 'comentarios') this.marcarComentariosVistos();
  }

  // Ao abrir a aba, os comentarios exibidos passam a contar como vistos (o sininho
  // continua aparecendo nesta visualizacao; na proxima carga eles ja vem lidos).
  private marcarComentariosVistos(): void {
    if (this.comentariosMarcadosComoVistos) return;
    this.comentariosMarcadosComoVistos = true;

    const ids = this.comentariosRecentes.filter(c => !c.visualizado).map(c => c.id);
    if (ids.length === 0) return;

    this.comentarioService.marcarVisualizados(ids).subscribe({
      next: () => {
        this.contagens = { ...this.contagens, naoVisualizados: 0 };
        this.paraVoceComentarios.atualizar(0);
        this.cdr.markForCheck();
      },
      error: () => { this.comentariosMarcadosComoVistos = false; },
    });
  }

  temFiltroAtivo(): boolean {
    return !!(this.filtroInteracao || this.filtroTarefa || this.filtroEscolas.size || this.filtroResponsaveis.size || this.filtroAutores.size || this.buscaTexto.trim());
  }

  descricaoFiltros(): string {
    const rotulos: string[] = [];
    if (this.filtroInteracao === 'mencoes') rotulos.push('Mencoes a voce');
    if (this.filtroInteracao === 'respostas') rotulos.push('Respostas aos seus comentarios');
    if (this.filtroInteracao === 'aguardando') rotulos.push('Aguardando sua atencao');
    if (this.filtroInteracao === 'respondidos') rotulos.push('Ja respondi');
    if (this.filtroTarefa === 'recentes') rotulos.push('Ultimas 24 horas');
    if (this.filtroTarefa === 'anexos') rotulos.push('Com anexos');
    if (this.filtroEscolas.size) rotulos.push('Escolas: ' + this.filtroEscolas.size);
    if (this.filtroResponsaveis.size) rotulos.push('Responsaveis: ' + this.filtroResponsaveis.size);
    if (this.filtroAutores.size) rotulos.push('Autores: ' + this.filtroAutores.size);
    if (this.buscaTexto.trim()) rotulos.push('Busca: ' + this.buscaTexto.trim());
    return rotulos.join(' + ');
  }

  selecionarInteracao(filtro: FiltroInteracao): void {
    this.filtroInteracao = this.filtroInteracao === filtro ? null : filtro;
    this.recarregarCaixa();
  }

  selecionarTarefa(filtro: FiltroTarefa): void {
    this.filtroTarefa = this.filtroTarefa === filtro ? null : filtro;
    this.recarregarCaixa();
  }

  toggleEscola(nome: string): void {
    if (this.filtroEscolas.has(nome)) this.filtroEscolas.delete(nome); else this.filtroEscolas.add(nome);
    this.filtroEscolas = new Set(this.filtroEscolas);
    this.recarregarCaixa();
  }

  toggleResponsavel(id: number): void {
    if (this.filtroResponsaveis.has(id)) this.filtroResponsaveis.delete(id); else this.filtroResponsaveis.add(id);
    this.filtroResponsaveis = new Set(this.filtroResponsaveis);
    this.recarregarCaixa();
  }

  toggleAutor(id: number): void {
    if (this.filtroAutores.has(id)) this.filtroAutores.delete(id); else this.filtroAutores.add(id);
    this.filtroAutores = new Set(this.filtroAutores);
    this.recarregarCaixa();
  }

  aplicarBusca(): void {
    this.recarregarCaixa();
  }

  get escolasFiltradas(): string[] {
    const q = this.buscaEscola.trim().toLowerCase();
    return q ? this.opcoesEscolas.filter(e => e.toLowerCase().includes(q)) : this.opcoesEscolas;
  }

  get responsaveisFiltrados(): { usuarioId: number; nome: string }[] {
    const q = this.buscaResponsavel.trim().toLowerCase();
    return q ? this.opcoesResponsaveis.filter(r => r.nome.toLowerCase().includes(q)) : this.opcoesResponsaveis;
  }

  get autoresFiltrados(): { usuarioId: number; nome: string }[] {
    const q = this.buscaAutor.trim().toLowerCase();
    return q ? this.opcoesAutores.filter(a => a.nome.toLowerCase().includes(q)) : this.opcoesAutores;
  }

  carregarOpcoesFiltro(): void {
    this.comentarioService.opcoesFiltroCaixa().subscribe({
      next: r => {
        this.opcoesEscolas = r.escolas || [];
        this.opcoesResponsaveis = r.responsaveis || [];
        this.opcoesAutores = r.autores || [];
        this.cdr.markForCheck();
      },
      error: () => { },
    });
  }

  limparFiltros(): void {
    if (!this.temFiltroAtivo()) return;
    this.filtroInteracao = null;
    this.filtroTarefa = null;
    this.filtroEscolas.clear();
    this.filtroResponsaveis.clear();
    this.filtroAutores.clear();
    this.buscaTexto = '';
    this.buscaEscola = '';
    this.buscaResponsavel = '';
    this.buscaAutor = '';
    this.recarregarCaixa();
  }

  carregarMaisComentarios(): void {
    if (this.carregandoMaisComentarios || !this.temMaisComentarios) return;
    this.carregandoMaisComentarios = true;
    this.comentarioService.caixaDeEntrada({
      skip: this.comentariosRecentes.length,
      take: 20,
      interacao: this.filtroInteracao,
      tarefa: this.filtroTarefa,
      escola: Array.from(this.filtroEscolas),
      responsavel: Array.from(this.filtroResponsaveis),
      autor: Array.from(this.filtroAutores),
      busca: this.buscaTexto.trim() || null,
    }).subscribe({
      next: r => {
        this.comentariosRecentes = [...this.comentariosRecentes, ...r.itens];
        this.temMaisComentarios = r.temMais;
        this.contagens = r.contagens;
        this.carregandoMaisComentarios = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.carregandoMaisComentarios = false;
        this.snackbar.open('Nao foi possivel carregar mais comentarios.', 'OK', { duration: 3000 });
      },
    });
  }

  resumoComentario(texto: string, limite = 140): string {
    const div = document.createElement('div');
    div.innerHTML = texto || '';
    const limpo = (div.textContent || '').replace(/\s+/g, ' ').trim();
    if (!limpo) return 'Imagem anexada';
    return limpo.length > limite ? `${limpo.slice(0, limite).trimEnd()}...` : limpo;
  }

  abrirSeletorBanner(): void {
    this.bannerInput.nativeElement.click();
  }

  onBannerSelecionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';

    if (!arquivo) return;
    if (!this.usuario) return;

    if (!arquivo.type.startsWith('image/')) {
      this.snackbar.open('Selecione um arquivo de imagem.', 'OK', { duration: 3000 });
      return;
    }

    if (arquivo.size > 5 * 1024 * 1024) {
      this.snackbar.open('A imagem deve ter no máximo 5MB.', 'OK', { duration: 3000 });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const imageUrl = reader.result as string;

      const el = this.bannerEl?.nativeElement;
      const aspectRatio = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 8;

      const dialogRef = this.dialog.open(BannerCropDialogComponent, {
        width: '760px',
        maxWidth: '95vw',
        data: { imageUrl, aspectRatio },
      });

      dialogRef.afterClosed().subscribe((blob: Blob | null) => {
        if (!blob) return;
        const arquivoCortado = new File([blob], 'banner.jpg', { type: 'image/jpeg' });
        this.uploadBanner(arquivoCortado);
      });
    };
    reader.readAsDataURL(arquivo);
  }

  private uploadBanner(arquivo: File): void {
    if (!this.usuario) return;

    this.carregandoBanner = true;
    this.usuarioService.atualizarBanner(this.usuario.id, arquivo).subscribe({
      next: usuario => {
        this.auth.atualizarUsuario(usuario);
        this.carregandoBanner = false;
        this.snackbar.open('Capa atualizada com sucesso.', 'OK', { duration: 3000 });
      },
      error: () => {
        this.carregandoBanner = false;
        this.snackbar.open('Não foi possível atualizar a capa.', 'OK', { duration: 3000 });
      },
    });
  }

  removerBanner(): void {
    if (!this.usuario || !this.usuario.banner) return;

    this.carregandoBanner = true;
    this.usuarioService.removerBanner(this.usuario.id).subscribe({
      next: usuario => {
        this.auth.atualizarUsuario(usuario);
        this.carregandoBanner = false;
        this.snackbar.open('Capa removida.', 'OK', { duration: 3000 });
      },
      error: () => {
        this.carregandoBanner = false;
        this.snackbar.open('Não foi possível remover a capa.', 'OK', { duration: 3000 });
      },
    });
  }

  statusLabel(s: StatusTarefa): string { return STATUS_LABEL[s] || ''; }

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

  toggleStatusMenu(event: Event, tarefa: Tarefa) {
    event.stopPropagation();
    if (this.statusMenu?.id === tarefa.id) {
      this.statusMenu = null;
      return;
    }
    this.statusMenu = tarefa;
    const el = (event.target as HTMLElement).closest('.mini-status') ?? (event.target as HTMLElement);
    const rect = el.getBoundingClientRect();
    this.statusMenuPos = { top: rect.bottom + 6, left: rect.left - 90 };
  }

  @HostListener('document:click', ['$event'])
  fecharStatusMenu(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('.mini-status') || target.closest('.status-dropdown')) return;
    this.statusMenu = null;
  }

  alterarStatus(tarefa: Tarefa, status: StatusTarefa) {
    if (tarefa.status === status) return;
    const anterior = tarefa.status;
    tarefa.status = status;
    this.agrupar();
    this.cdr.detectChanges();

    this.tarefaService.mover({ id: tarefa.id, status, ordem: tarefa.ordem, usuarioId: this.auth.usuario()?.id }).subscribe({
      error: () => {
        tarefa.status = anterior;
        this.agrupar();
        this.cdr.detectChanges();
      },
    });
  }

  abrirTarefa(tarefa: Tarefa) {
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
        next: () => {
          this.recarregar();
          this.meuDiaService.recarregar();
        },
        error: err => console.error('Erro ao salvar:', err),
      });
    });
  }

  abrirComentario(recente: ComentarioCaixa): void {
    const tarefa = this.todasTarefas.find(t => t.id === recente.tarefaId);
    if (tarefa) {
      this.abrirTarefa(tarefa);
      return;
    }
    this.tarefaService.obter(recente.tarefaId).subscribe({ next: t => this.abrirTarefa(t) });
  }

  htmlComentario(texto: string): string {
    return tokenizarHtml(texto || '');
  }

  abrirImagemComentario(event: MouseEvent, comentario?: ComentarioCaixa): void {
    const imagem = (event.target as HTMLElement).closest('img');
    if (!imagem) {
      if (comentario) this.abrirComentario(comentario);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const src = imagem.getAttribute('src');
    if (!src) return;
    this.dialog.open(ChatLightboxDialogComponent, {
      width: '100vw', height: '100vh', maxWidth: '100vw', maxHeight: '100vh',
      panelClass: 'chat-lightbox-panel',
      data: { src: comToken(src), nome: imagem.alt || 'Imagem do comentário' },
    });
  }

  iniciarResposta(comentario: ComentarioCaixa, event: Event): void {
    event.stopPropagation();
    this.respondendoComentarioId = this.respondendoComentarioId === comentario.id ? null : comentario.id;
    this.respostaTexto = '';
    this.respostaHtml = '';
    this.mostrarMencoesResposta = false;
  }

  onRespostaInput(event: Event): void {
    const el = event.target as HTMLElement;
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) { this.mostrarMencoesResposta = false; return; }
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE) { this.mostrarMencoesResposta = false; return; }
    const text = node.textContent || '';
    const offset = range.startOffset;
    const before = text.substring(0, offset);
    const match = before.match(/@([^\s@]*)$/);
    if (!match) { this.mostrarMencoesResposta = false; return; }
    const atIndex = offset - match[0].length;
    if (atIndex > 0 && !/\s/.test(text[atIndex - 1])) { this.mostrarMencoesResposta = false; return; }
    this.mencaoTermoResposta = match[1];
    this.mostrarMencoesResposta = true;
    this.respostaTexto = (el.textContent || '').trim();
  }

  selecionarMencaoResposta(membro: MembroMencao): void {
    this.mostrarMencoesResposta = false;
    const editor = document.querySelector('.comentario-resposta-rapida .editor-content') as HTMLElement | null;
    if (!editor) return;

    const termo = this.mencaoTermoResposta;
    const mencaoHtml = `<span data-mention="${membro.usuarioId}" class="mencao-tag">@${membro.usuarioNome}</span>&nbsp;`;

    editor.focus();
    const sel = window.getSelection();
    let replaced = false;
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent || '';
        const offset = range.startOffset;
        let at = -1;
        if (termo && offset >= termo.length + 1 && text.substring(offset - termo.length - 1, offset - termo.length) === '@' && text.substring(offset - termo.length, offset) === termo) {
          at = offset - termo.length - 1;
        } else {
          at = text.lastIndexOf('@' + termo, offset);
        }
        if (at >= 0) {
          range.setStart(node, at);
          range.setEnd(node, at + 1 + termo.length);
          range.deleteContents();
          const frag = (document as any).createRange().createContextualFragment(mencaoHtml);
          range.insertNode(frag);
          replaced = true;
        }
      }
    }

    if (!replaced) {
      const html = editor.innerHTML;
      const trailingMatch = html.match(/(<br\s*\/?>|\s)+$/i);
      const trailing = trailingMatch ? trailingMatch[0] : '';
      const core = trailing ? html.slice(0, html.length - trailing.length) : html;
      const novoCore = core.replace(new RegExp(`@${this.escapeRegexMencao(termo)}$`), mencaoHtml);
      editor.innerHTML = novoCore + trailing;
    }

    this.respostaHtml = editor.innerHTML;
    this.respostaTexto = (editor.textContent || '').trim();

    setTimeout(() => {
      editor.innerHTML = this.respostaHtml;
      this.respostaHtml = editor.innerHTML;
      this.respostaTexto = (editor.textContent || '').trim();
      editor.focus();
      const r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
      const s = window.getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
    });
  }

  private escapeRegexMencao(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  format(cmd: string, value?: string): void {
    document.execCommand(cmd, false, value);
  }

  enviarRespostaRapida(comentario: ComentarioCaixa, event: Event): void {
    event.stopPropagation();
    const editor = document.querySelector('.comentario-resposta-rapida .editor-content') as HTMLElement | null;
    const html = (editor?.innerHTML || this.respostaTexto).trim();
    if (!html || html === '<br>' || !this.auth.usuario()?.id || this.enviandoResposta) return;
    const usuarioId = this.auth.usuario()!.id;
    this.enviandoResposta = true;
    this.comentarioService.criar({ texto: html, tarefaId: comentario.tarefaId, usuarioId, comentarioPaiId: comentario.id }).subscribe({
      next: () => {
        this.mencaoService.processarMencoes(html, comentario.membros, comentario.tarefaChave || '', comentario.tarefaTitulo, usuarioId, comentario.projetoNome, comentario.tarefaId, comentario.projetoId);
        this.enviandoResposta = false;
        this.respondendoComentarioId = null;
        this.respostaTexto = '';
        this.respostaHtml = '';
        this.recarregarCaixa();
      },
      error: () => {
        this.enviandoResposta = false;
        this.snackbar.open('Não foi possível enviar a resposta.', 'OK', { duration: 3000 });
      },
    });
  }

  private recarregarCaixa(): void {
    this.carregandoComentarios = true;
    this.comentarioService.caixaDeEntrada({
      skip: 0,
      take: 20,
      interacao: this.filtroInteracao,
      tarefa: this.filtroTarefa,
      escola: Array.from(this.filtroEscolas),
      responsavel: Array.from(this.filtroResponsaveis),
      autor: Array.from(this.filtroAutores),
      busca: this.buscaTexto.trim() || null,
    }).subscribe({
      next: r => {
        this.comentariosRecentes = r.itens;
        this.temMaisComentarios = r.temMais;
        this.contagens = r.contagens;
        this.paraVoceComentarios.atualizar(r.contagens?.naoVisualizados ?? 0);
        this.carregandoComentarios = false;
        if (this.aba === 'comentarios') this.marcarComentariosVistos();
        this.cdr.markForCheck();
      },
      error: () => {
        this.comentariosRecentes = [];
        this.temMaisComentarios = false;
        this.carregandoComentarios = false;
        this.cdr.markForCheck();
      },
    });
  }

  private carregar() {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) {
      this.carregando = false;
      return;
    }
    this.carregando = true;
    forkJoin({
      tarefas: this.tarefaService.listarDashboard(),
      caixa: this.comentarioService.caixaDeEntrada({ take: 20, interacao: this.filtroInteracao, tarefa: this.filtroTarefa, escola: Array.from(this.filtroEscolas), responsavel: Array.from(this.filtroResponsaveis), autor: Array.from(this.filtroAutores), busca: this.buscaTexto.trim() || null }),
    }).subscribe({
      next: ({ tarefas, caixa }) => {
        this.todasTarefas = tarefas;
        this.comentariosRecentes = caixa.itens;
        this.temMaisComentarios = caixa.temMais;
        this.contagens = caixa.contagens;
        this.paraVoceComentarios.atualizar(caixa.contagens?.naoVisualizados ?? 0);
        this.agrupar();
        this.carregando = false;
        if (this.aba === 'comentarios') this.marcarComentariosVistos();
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Erro ao carregar dashboard:', err);
        this.carregando = false;
      },
    });
  }

  private recarregar() {
    this.carregar();
  }

  private agrupar() {
    const ativas = this.todasTarefas.filter(t => t.status !== StatusTarefa.Feito && t.status !== StatusTarefa.Cancelado);
    const map = new Map<number, GrupoProjeto>();
    for (const t of ativas) {
      if (!map.has(t.projetoId)) {
        map.set(t.projetoId, { projetoId: t.projetoId, projetoNome: t.projetoNome, projetoIcone: t.projetoIcone, projetoCor: t.projetoCor, tarefas: [] });
      }
      map.get(t.projetoId)!.tarefas.push(t);
    }
    this.tarefasAgrupadas = Array.from(map.values());
  }
}
