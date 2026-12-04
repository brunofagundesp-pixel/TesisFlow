import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener } from '@angular/core';
import { Subscription } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DatePipe } from '@angular/common';
import { TarefaService } from './tarefa.service';
import { MeuDiaService } from '../../core/services/meu-dia.service';
import { ComentarioService } from './comentario.service';
import { AnexoService } from './anexo.service';
import { HistoricoTarefaService } from './historico-tarefa.service';
import { AuthService } from '../../core/services/auth.service';
import { AuthUrlPipe, tokenizarHtml } from '../../core/auth-url';
import { MencaoService } from '../../core/services/mencao.service';
import { NotificacaoService } from '../../core/services/notificacao.service';
import { ImagemService } from '../../core/services/imagem.service';
import { criarMarcacaoImagemComentario, prepararHtmlComentario } from '../../core/utils/comentario-imagem.util';
import { Tarefa, Comentario, Anexo, HistoricoTarefa, Reacao, TarefaSave, StatusTarefa, PrioridadeTarefa, ProjetoMembro, ColegioRef, Categoria } from '../../core/models';
import { ProjetoService } from '../projetos/projeto.service';
import { ColegioSelectComponent } from '../../shared/colegio-select/colegio-select';
import { CategoriaService } from '../categorias/categoria.service';
import { toDateTimeLocal, toUtcIso } from '../../core/utils/date.util';
import { baixarEventoIcs } from '../../core/utils/calendar.util';
import { membrosEfetivos } from '../../core/utils/projeto.util';
import { ReacaoPickerComponent } from '../../shared/reacao-picker';
import { SubtarefasTarefaComponent } from './subtarefas-tarefa';
import { ChecklistTarefaComponent } from './checklist-tarefa';

interface EventoHistorico { icon: string; mensagem: string; autor: string; data: string; timestamp: number; }

@Component({
  selector: 'app-tarefa-detalhe',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, MatExpansionModule, MatTooltipModule, DatePipe, ColegioSelectComponent, AuthUrlPipe, ReacaoPickerComponent, SubtarefasTarefaComponent, ChecklistTarefaComponent],
  templateUrl: './tarefa-detalhe-page.html',
  styleUrl: './tarefa-detalhe-page.scss',
})
export class TarefaDetalheComponent implements OnInit, OnDestroy {
  form!: FormGroup;
  tarefa!: Tarefa;
  comentarios: Comentario[] = [];
  temMaisComentarios = false;
  carregandoMaisComentarios = false;
  private comentariosSkip = 0;
  readonly comentariosPorPagina = 10;
  anexos: Anexo[] = [];
  anexosExpandidos = false;
  historico: HistoricoTarefa[] = [];
  enviandoComentario = false; enviandoAnexo = false; dragOver = false; carregando = true;
  editandoDescricao = false; editandoComentarioId: number | null = null;
  comentarioEditHtml = ''; novoComentarioHtml = '';
  respondendoComentarioId: number | null = null; respostaHtml = '';
  minhaReacao: Record<number, string> = {}; reacoesMap: Record<number, Reacao[]> = {};
  atividadeTab: 'comentarios' | 'historico' = 'comentarios';
  readonly apiUrl = 'http://localhost:5051/api';
  readonly emojis = ['👍', '❤️', '😄', '🎉', '😮', '😢'];
  readonly emojiToCode: Record<string, string> = { '👍': ':like:', '❤️': ':heart:', '😄': ':laugh:', '🎉': ':party:', '😮': ':wow:', '😢': ':sad:' };
  readonly codeToEmoji: Record<string, string> = { ':like:': '👍', ':heart:': '❤️', ':laugh:': '😄', ':party:': '🎉', ':wow:': '😮', ':sad:': '😢' };
  statusOptions = [{value:StatusTarefa.Backlog,label:'Backlog'},{value:StatusTarefa.Fazer,label:'A Fazer'},{value:StatusTarefa.Andamento,label:'Em Andamento'},{value:StatusTarefa.Revisao,label:'Revisao'},{value:StatusTarefa.Feito,label:'Concluido'},{value:StatusTarefa.Cancelado,label:'Cancelado'}];
  prioridadeOptions = [{value:PrioridadeTarefa.Baixa,label:'Baixa'},{value:PrioridadeTarefa.Media,label:'Media'},{value:PrioridadeTarefa.Alta,label:'Alta'},{value:PrioridadeTarefa.Critica,label:'Critica'}];
  categorias: Categoria[] = [];
  membros: ProjetoMembro[] = [];
  private loaded = { comentarios: false, anexos: false, historico: false };
  private routeSub?: Subscription;
  private cargaAtual = 0;

  contentHeight = 600;

  calcHeight() { this.contentHeight = window.innerHeight - 130; }

  @HostListener('window:resize') onResize() { this.calcHeight(); }

  ngOnDestroy() {
    this.routeSub?.unsubscribe();
    document.querySelectorAll('.app-main, .app-content, .mat-drawer-content, mat-sidenav-content')
      .forEach(el => (el as HTMLElement).style.overflow = '');
  }

  podeEditar(): boolean {
    if (this.auth.isMaster()) return true;
    const uid = this.auth.usuario()?.id;
    if (uid == null || !this.tarefa) return false;
    if (this.tarefa.criadorId === uid) return true;
    return (this.tarefa.responsaveis || []).some((r: any) => r.id === uid);
  }

  constructor(
    private route: ActivatedRoute, private router: Router, private fb: FormBuilder,
    private tarefaService: TarefaService, private comentarioService: ComentarioService,
    private anexoService: AnexoService, private historicoService: HistoricoTarefaService,
    private mencaoService: MencaoService, private projetoService: ProjetoService,
    private categoriaService: CategoriaService,
    public auth: AuthService, private cdr: ChangeDetectorRef,
    private notificacaoService: NotificacaoService,
    private imagemService: ImagemService,
    private meuDiaService: MeuDiaService,
  ) {}

  ngOnInit() {
    this.calcHeight();
    document.querySelectorAll('.app-main, .app-content, .mat-drawer-content, mat-sidenav-content')
      .forEach(el => (el as HTMLElement).style.overflow = 'hidden');

    // O Angular reaproveita a mesma instancia ao navegar entre /tarefas/:chave.
    this.routeSub = this.route.paramMap.subscribe(params => {
      const chave = params.get('chave') || '';
      if (chave) this.carregarTarefa(chave);
    });
  }

  private resetarEstado(): void {
    this.carregando = true;
    this.comentarios = [];
    this.anexos = [];
    this.historico = [];
    this.comentariosSkip = 0;
    this.temMaisComentarios = false;
    this.carregandoMaisComentarios = false;
    this.editandoDescricao = false;
    this.editandoComentarioId = null;
    this.respondendoComentarioId = null;
    this.novoComentarioHtml = '';
    this.reacoesMap = {};
    this.minhaReacao = {};
    this.anexosExpandidos = false;
    this.loaded = { comentarios: false, anexos: false, historico: false };
  }

  private carregarTarefa(chave: string): void {
    const carga = ++this.cargaAtual;

    this.resetarEstado();

    this.tarefaService.obterPorChave(chave).subscribe({
      next: t => {
        // Ignora resposta antiga se o usuario ja navegou para outra tarefa.
        if (carga !== this.cargaAtual) return;

        this.tarefa = t;
        this.notificacaoService.marcarTarefaLida(t.id);
        this.categoriaService.listarPorProjeto(t.projetoId).subscribe(c => {
          if (carga === this.cargaAtual) this.categorias = c;
        });
        this.form = this.fb.group({
          titulo: [t.titulo, [Validators.required, Validators.maxLength(300)]],
          descricao: [t.descricao || '', Validators.maxLength(5000)],
          status: [t.status, Validators.required], prioridade: [t.prioridade, Validators.required],
          tipo: [t.tipo, Validators.required], responsavelIds: [t.responsaveis.map(r => r.id)],
          colegio: [t.colegioId ? { id: t.colegioId, nome: t.colegioNome || '' } : null],
          contatoNome: [t.contatoNome || ''],
          dataEntrega: [toDateTimeLocal(t.dataEntrega)],
        });
        if (!this.podeEditar()) this.form.disable();
        this.carregarComentarios(); this.carregarAnexos(); this.carregarHistorico();
        this.projetoService.obter(t.projetoId).subscribe(p => {
          if (carga === this.cargaAtual) this.membros = membrosEfetivos(p, this.auth.usuario());
        });
      },
      error: () => {
        if (carga === this.cargaAtual) this.carregando = false;
      },
    });
  }

  get descricaoHtml(): string {
    const val = this.form?.get('descricao')?.value || '';
    if (!val || val.trim().length === 0) return '<span class="descricao-placeholder">Adicione uma descricao...</span>';
    return tokenizarHtml(val);
  }
  comentarioHtml(c: Comentario): string { return (c.texto && c.texto.trim()) ? c.texto : '<span class="descricao-placeholder">Vazio</span>'; }

  abrirSubtarefa(tarefa: Tarefa): void {
    if (!tarefa.chave) return;
    this.router.navigate(['/tarefas', tarefa.chave]);
  }
  toggleEditDescricao() { this.editandoDescricao = !this.editandoDescricao; if (!this.editandoDescricao) { const e = document.querySelector('.descricao-panel .editor-content') as HTMLElement; if (e) this.form.patchValue({descricao: e.innerHTML}); } }
  salvarDescricao() { this.toggleEditDescricao(); }
  format(cmd: string, value?: string) { document.execCommand(cmd, false, value); }
  inserirLink() { const url = prompt('URL:'); if (url) document.execCommand('createLink', false, url); }
  inserirCodigo() { const s = window.getSelection(); if (s?.rangeCount) { const r = s.getRangeAt(0); const code = document.createElement('code'); code.style.cssText='background:var(--tf-surface-hover);padding:2px 6px;border-radius:4px;font-size:0.85em;'; code.textContent = r.toString()||'codigo'; r.deleteContents(); r.insertNode(code); } }
  imagemAmpliada: string | null = null;
  onDescricaoPaste(event: ClipboardEvent) { const items = event.clipboardData?.items; if (!items) return; for (let i = 0; i < items.length; i++) { const item = items[i]; if (item.type.startsWith('image/')) { event.preventDefault(); const file = item.getAsFile(); if (file) { this.imagemService.upload(file, this.auth.usuario()?.id).subscribe({ next: res => this.inserirImagemHtml(res.url), error: () => {} }); } return; } } }
  onComentarioPaste(event: ClipboardEvent) { const items = event.clipboardData?.items; if (!items) return; for (let i = 0; i < items.length; i++) { const item = items[i]; if (item.type.startsWith('image/')) { event.preventDefault(); const file = item.getAsFile(); if (file) { this.imagemService.upload(file, this.auth.usuario()?.id).subscribe({ next: res => this.inserirImagemComentario(res.url), error: () => {} }); } return; } } }
  private inserirImagemHtml(url: string) { document.execCommand('insertHTML', false, `<img src="${url}" class="descricao-img" />`); }
  private inserirImagemComentario(url: string) { document.execCommand('insertHTML', false, criarMarcacaoImagemComentario(url)); }
  @HostListener('click', ['$event']) removerImagemComentarioPendente(event: MouseEvent) { const botao = (event.target as HTMLElement).closest('.comentario-imagem-remover'); if (!botao) return; event.preventDefault(); event.stopPropagation(); botao.closest('.comentario-imagem-pendente')?.remove(); }
  onDescricaoViewClick(event: MouseEvent) { const img = (event.target as HTMLElement).closest('img.descricao-img'); if (img) { event.stopPropagation(); this.imagemAmpliada = (img as HTMLImageElement).src; return; } this.toggleEditDescricao(); }
  onComentarioClick(event: MouseEvent, c: Comentario) { const img = (event.target as HTMLElement).closest('img.comentario-img'); if (img) { event.stopPropagation(); this.imagemAmpliada = (img as HTMLImageElement).src; return; } if (this.isOwner(c)) this.iniciarEdicaoComentario(c); }
  fecharImagem() { this.imagemAmpliada = null; }
  baixarImagem() { if (!this.imagemAmpliada) return; const url = this.imagemAmpliada.includes('?') ? `${this.imagemAmpliada}&download=1` : `${this.imagemAmpliada}?download=1`; const a = document.createElement('a'); a.href = url; a.download = ''; document.body.appendChild(a); a.click(); document.body.removeChild(a); }
  adicionarAoCalendario() { baixarEventoIcs(this.tarefa); }
  get isOwner(): (c: Comentario) => boolean { return (c: Comentario) => c.usuarioId === this.auth.usuario()?.id; }
  respostasDoComentario(paiId: number): Comentario[] { return this.comentarios.filter(c => c.comentarioPaiId === paiId); }
  comentariosPrincipais(): Comentario[] { return this.comentarios.filter(c => !c.comentarioPaiId); }

  carregarComentarios() { this.comentariosSkip = 0; this.comentarioService.listar(this.tarefa.id, 0, this.comentariosPorPagina).subscribe(res => { this.comentarios = res.comentarios; this.temMaisComentarios = res.temMais; this.comentariosSkip = res.comentarios.filter(c => !c.comentarioPaiId).length; this.carregarReacoes(res.comentarios.map(c => c.id)); this.verificar(); }); }
  carregarMaisComentarios() { if (this.carregandoMaisComentarios) return; this.carregandoMaisComentarios = true; this.comentarioService.listar(this.tarefa.id, this.comentariosSkip, this.comentariosPorPagina).subscribe({ next: res => { this.comentarios = [...this.comentarios, ...res.comentarios]; this.temMaisComentarios = res.temMais; this.comentariosSkip += res.comentarios.filter(c => !c.comentarioPaiId).length; this.carregarReacoes(res.comentarios.map(c => c.id)); this.carregandoMaisComentarios = false; }, error: () => this.carregandoMaisComentarios = false }); }
  carregarAnexos() { this.anexoService.listar(this.tarefa.id).subscribe(a => { this.anexos = a; if (a.length || this.tarefaCriadaHoje()) this.anexosExpandidos = true; this.verificar(); }); }

  private tarefaCriadaHoje(): boolean {
    const criacao = this.tarefa?.dataCriacao;
    if (!criacao) return false;
    return new Date(criacao).toDateString() === new Date().toDateString();
  }
  carregarHistorico() { this.historicoService.listar(this.tarefa.id).subscribe(h => { this.historico = h; this.verificar(); }); }
  verificar() { this.loaded.anexos = this.loaded.comentarios = this.loaded.historico = true; if (this.carregando) setTimeout(() => { this.carregando = false; this.cdr.detectChanges(); }, 300); }

  carregarReacoes(ids: number[]) { if (ids.length === 0) return; this.comentarioService.listarReacoesVarias(ids).subscribe(map => { const uid = this.auth.usuario()?.id; for (const id of ids) { const reacoes = map[id] ?? []; this.reacoesMap[id] = reacoes; if (uid) for (const re of reacoes) { if (re.usuarios.some(u => u.usuarioId === uid)) this.minhaReacao[id] = this.codeToEmoji[re.emoji] || re.emoji; } } this.cdr.detectChanges(); }); }
  reagir(c: Comentario, emoji: string) { const uid = this.auth.usuario()?.id; if (!uid) return; this.comentarioService.reagir(c.id, {emoji: this.emojiToCode[emoji] || emoji, usuarioId: uid}).subscribe(r => { this.reacoesMap[c.id] = r; if (r.some(x => x.usuarios.some(u => u.usuarioId === uid))) this.minhaReacao[c.id] = emoji; else delete this.minhaReacao[c.id]; this.cdr.detectChanges(); }); }
  getReacoes(c: Comentario): Reacao[] { return (this.reacoesMap[c.id] || []).map(r => ({...r, emoji: this.codeToEmoji[r.emoji] || r.emoji})); }

  get timeline(): EventoHistorico[] {
    const ev: EventoHistorico[] = [];
    ev.push({icon:'add_circle', mensagem:`<strong>${this.tarefa.criadorNome}</strong> criou esta tarefa`, autor:this.tarefa.criadorNome, data:this.tarefa.dataCriacao, timestamp:new Date(this.tarefa.dataCriacao).getTime()});
    for (const h of this.historico) ev.push({icon:'edit', mensagem:`<strong>${h.usuarioNome}</strong> alterou <em>${h.campo}</em><br><span class="historico-diff">${h.valorAntigo||'Nenhum'}</span> → <span class="historico-diff">${h.valorNovo||'Nenhum'}</span>`, autor:h.usuarioNome, data:h.dataCriacao, timestamp:new Date(h.dataCriacao).getTime()});
    for (const a of this.anexos) ev.push({icon:'attach_file', mensagem:`<strong>${a.usuarioNome}</strong> anexou <em>${a.nomeArquivo}</em>`, autor:a.usuarioNome, data:a.dataCriacao, timestamp:new Date(a.dataCriacao).getTime()});
    return ev.sort((a,b) => b.timestamp - a.timestamp);
  }

  enviarComentario() { const editor = document.querySelector('.novo-comentario-editor .editor-content') as HTMLElement; const html = prepararHtmlComentario(editor); if (!html || html === '<br>') return; const uid = this.auth.usuario()!.id; this.enviandoComentario = true; this.comentarioService.criar({texto:html, tarefaId:this.tarefa.id, usuarioId:uid}).subscribe({next:()=>{this.novoComentarioHtml=''; if(editor) editor.innerHTML=''; this.enviandoComentario=false; this.carregarComentarios(); this.mencaoService.processarMencoes(html, this.membros, this.tarefa.chave||'', this.tarefa.titulo, uid, this.tarefa.projetoNome, this.tarefa.id, this.tarefa.projetoId);}, error:()=>this.enviandoComentario=false}); }
  iniciarEdicaoComentario(c: Comentario) { if (this.editandoComentarioId !== c.id) { this.editandoComentarioId = c.id; this.comentarioEditHtml = c.texto; } }
  cancelarEdicaoComentario() { this.editandoComentarioId = null; this.comentarioEditHtml = ''; }
  salvarEdicaoComentario(c: Comentario) { const editor = document.querySelector(`.comentario-editor-${c.id} .editor-content`) as HTMLElement; const texto = prepararHtmlComentario(editor); this.comentarioService.atualizar(c.id, {texto, tarefaId:c.tarefaId, usuarioId:c.usuarioId}).subscribe({next:()=>{this.editandoComentarioId=null; this.carregarComentarios();}}); }
  excluirComentario(c: Comentario) { if (!confirm('Excluir?')) return; this.comentarioService.excluir(c.id, c.usuarioId).subscribe({next:()=>this.carregarComentarios()}); }
  responder(c: Comentario) { this.respondendoComentarioId = c.comentarioPaiId || c.id; this.respostaHtml = ''; }
  cancelarResposta() { this.respondendoComentarioId = null; }
  enviarResposta(c: Comentario) { const editor = document.querySelector(`.resposta-editor-${c.id} .editor-content`) as HTMLElement; const html = prepararHtmlComentario(editor); if (!html||html==='<br>') return; const uid = this.auth.usuario()!.id; this.comentarioService.criar({texto:html, tarefaId:this.tarefa.id, usuarioId:uid, comentarioPaiId:c.comentarioPaiId||c.id}).subscribe({next:()=>{this.respondendoComentarioId=null; this.carregarComentarios(); this.mencaoService.processarMencoes(html, this.membros, this.tarefa.chave||'', this.tarefa.titulo, uid, this.tarefa.projetoNome, this.tarefa.id, this.tarefa.projetoId);}}); }
  formatarTamanho(b: number): string { if (b<1024) return b+' B'; if (b<1048576) return (b/1024).toFixed(1)+' KB'; return (b/1048576).toFixed(1)+' MB'; }
  enviarArquivo(file: File) { this.enviandoAnexo=true; this.anexoService.upload(this.tarefa.id, file, this.auth.usuario()!.id).subscribe({next:()=>{this.enviandoAnexo=false; this.carregarAnexos();}, error:()=>this.enviandoAnexo=false}); }
  uploadAnexo(e: Event) {
    const files = (e.target as HTMLInputElement).files;
    if (!files) return;
    for (let i = 0; i < files.length; i++) this.enviarArquivo(files[i]);
    (e.target as HTMLInputElement).value = '';
  }
  excluirAnexo(id: number) { this.anexoService.excluir(id).subscribe({next:()=>this.carregarAnexos()}); }
  onDragOver(e: DragEvent) { e.preventDefault(); this.dragOver = true; }
  onDragLeave(e: DragEvent) { e.preventDefault(); this.dragOver = false; }
  onDrop(e: DragEvent) { e.preventDefault(); this.dragOver = false; const f = e.dataTransfer?.files?.[0]; if (f) this.enviarArquivo(f); }

  @HostListener('document:click', ['$event'])
  fecharMenusAcoes(e: MouseEvent) { const t = e.target as HTMLElement; if (!t.closest('.card-menu-btn') && !t.closest('.acao-dropdown')) { /* keep open */ } }

  salvar() { if (this.form.invalid) return; if (this.editandoDescricao) this.toggleEditDescricao(); const colegio: ColegioRef | null = this.form.value.colegio || null; this.tarefaService.atualizar(this.tarefa.id, {titulo:this.form.value.titulo, descricao:this.form.value.descricao, status:this.form.value.status, prioridade:this.form.value.prioridade, tipo:this.form.value.tipo, projetoId:this.tarefa.projetoId, responsavelIds:this.form.value.responsavelIds||[], criadorId:this.tarefa.criadorId, atorId:this.auth.usuario()?.id, colegioId:colegio?.id ?? null, colegioNome:colegio?.nome ?? null, contatoNome:this.form.value.contatoNome || null, dataEntrega:toUtcIso(this.form.value.dataEntrega)}).subscribe({next:()=>{ this.cdr.detectChanges(); this.meuDiaService.recarregar(); }}); }
}
