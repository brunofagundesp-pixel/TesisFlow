import { Component, ElementRef, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { Comentario, Reacao } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { AuthUrlPipe } from '../../core/auth-url';
import { ImagemService } from '../../core/services/imagem.service';
import { ComentarioService } from '../tarefas/comentario.service';
import { HistoricoAtendimento, HistoricoAtendimentoService } from './historico-atendimento.service';
import { ReacaoPickerComponent } from '../../shared/reacao-picker';
import { criarMarcacaoImagem, prepararHtmlComentario, MARCACAO_IMAGEM_COMENTARIO } from '../../core/utils/comentario-imagem.util';

@Component({
  selector: 'app-atividade-atendimento',
  standalone: true,
  imports: [
    CommonModule, FormsModule, DatePipe, MatIconModule, MatButtonModule,
    MatProgressSpinnerModule, MatTooltipModule, MatSnackBarModule,
    AuthUrlPipe, ReacaoPickerComponent,
  ],
  templateUrl: './atividade-atendimento.html',
  styleUrl: './atividade-atendimento.scss',
})
export class AtividadeAtendimentoComponent implements OnInit, OnChanges, OnDestroy {
  @Input() atendimentoId!: number;

  aba: 'comentarios' | 'historico' = 'comentarios';
  comentarios: Comentario[] = [];
  temMais = false;
  carregando = true;
  carregandoMais = false;
  enviando = false;
  historico: HistoricoAtendimento[] = [];
  carregandoHistorico = true;

  editandoId: number | null = null;
  editHtml = '';
  respondendoId: number | null = null;
  respostaHtml = '';

  reacoesMap: Record<number, Reacao[]> = {};
  minhaReacao: Record<number, string> = {};
  readonly emojis = ['👍', '❤️', '😄', '🎉', '🚀', '👀'];

  @ViewChild('novoEditor') novoEditor?: ElementRef<HTMLElement>;

  private take = 10;
  private carregandoHistoricoSub?: Subscription;

  constructor(
    private comentarioService: ComentarioService,
    private historicoService: HistoricoAtendimentoService,
    private imagemService: ImagemService,
    public auth: AuthService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.carregarComentarios();
    this.carregarHistorico();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['atendimentoId'] && !changes['atendimentoId'].firstChange) {
      this.comentarios = [];
      this.historico = [];
      this.carregarComentarios();
      this.carregarHistorico();
    }
  }

  ngOnDestroy(): void {
    this.carregandoHistoricoSub?.unsubscribe();
  }

  get isOwner(): (c: Comentario) => boolean {
    return (c: Comentario) => c.usuarioId === this.auth.usuario()?.id;
  }

  comentariosPrincipais(): Comentario[] {
    return this.comentarios.filter(c => c.comentarioPaiId == null);
  }

  respostasDoComentario(id: number): Comentario[] {
    return this.comentarios.filter(c => c.comentarioPaiId === id);
  }

  getReacoes(c: Comentario): Reacao[] {
    return this.reacoesMap[c.id] ?? [];
  }

  carregarComentarios(): void {
    if (!this.atendimentoId) return;
    this.carregando = true;
    this.comentarioService.listarPorAtendimento(this.atendimentoId, 0, this.take).subscribe({
      next: res => {
        this.comentarios = res.comentarios ?? [];
        this.temMais = res.temMais;
        this.carregando = false;
        this.carregarReacoes(this.comentarios.map(c => c.id));
        this.cdr.detectChanges();
      },
      error: () => {
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  carregarMaisComentarios(): void {
    if (!this.atendimentoId || this.carregandoMais) return;
    this.carregandoMais = true;
    const skip = this.comentariosPrincipais().length;
    this.comentarioService.listarPorAtendimento(this.atendimentoId, skip, this.take).subscribe({
      next: res => {
        const novos = res.comentarios ?? [];
        const ids = new Set(this.comentarios.map(c => c.id));
        this.comentarios = [...this.comentarios, ...novos.filter(c => !ids.has(c.id))];
        this.temMais = res.temMais;
        this.carregandoMais = false;
        this.carregarReacoes(novos.map(c => c.id));
        this.cdr.detectChanges();
      },
      error: () => {
        this.carregandoMais = false;
        this.cdr.detectChanges();
      },
    });
  }

  enviarComentario(): void {
    const editor = this.novoEditor?.nativeElement.querySelector('.editor-content') as HTMLElement | null;
    const texto = prepararHtmlComentario(editor);
    if (!texto || !texto.replace(/<[^>]*>/g, '').trim()) return;

    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;

    this.enviando = true;
    this.comentarioService.criar({ texto, atendimentoId: this.atendimentoId, usuarioId }).subscribe({
      next: () => {
        this.enviando = false;
        if (editor) editor.innerHTML = '';
        this.carregarComentarios();
      },
      error: () => {
        this.enviando = false;
        this.cdr.detectChanges();
      },
    });
  }

  responder(c: Comentario): void {
    this.respondendoId = c.comentarioPaiId || c.id;
    this.respostaHtml = '';
  }

  cancelarResposta(): void {
    this.respondendoId = null;
    this.respostaHtml = '';
  }

  enviarResposta(c: Comentario): void {
    const editor = document.querySelector(`.atendimento-resposta-editor-${c.id} .editor-content`) as HTMLElement | null;
    const texto = prepararHtmlComentario(editor);
    if (!texto || !texto.replace(/<[^>]*>/g, '').trim()) return;

    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;

    this.comentarioService.criar({
      texto,
      atendimentoId: this.atendimentoId,
      usuarioId,
      comentarioPaiId: this.respondendoId ?? c.id,
    }).subscribe({
      next: () => {
        this.respondendoId = null;
        this.respostaHtml = '';
        this.carregarComentarios();
      },
      error: () => this.cdr.detectChanges(),
    });
  }

  iniciarEdicao(c: Comentario): void {
    if (this.editandoId !== c.id) {
      this.editandoId = c.id;
      this.editHtml = c.texto;
    }
  }

  cancelarEdicao(): void {
    this.editandoId = null;
    this.editHtml = '';
  }

  salvarEdicao(c: Comentario): void {
    const editor = document.querySelector(`.atendimento-comentario-editor-${c.id} .editor-content`) as HTMLElement | null;
    const texto = prepararHtmlComentario(editor);
    const usuarioId = this.auth.usuario()?.id;
    if (!texto || !usuarioId) return;

    this.comentarioService.atualizar(c.id, { texto, atendimentoId: this.atendimentoId, usuarioId }).subscribe({
      next: atualizado => {
        this.editandoId = null;
        this.editHtml = '';
        this.comentarios = this.comentarios.map(item => item.id === c.id ? { ...item, texto: atualizado?.texto ?? texto } : item);
        this.cdr.detectChanges();
      },
      error: () => this.cdr.detectChanges(),
    });
  }

  excluir(c: Comentario): void {
    if (!confirm('Excluir este comentario?')) return;
    this.comentarioService.excluir(c.id, c.usuarioId).subscribe({
      next: () => this.carregarComentarios(),
      error: err => console.error('Erro ao excluir comentario:', err),
    });
  }

  reagir(c: Comentario, emoji: string): void {
    const usuarioId = this.auth.usuario()?.id;
    if (!usuarioId) return;
    this.comentarioService.reagir(c.id, { emoji, usuarioId }).subscribe({
      next: reacoes => {
        this.reacoesMap[c.id] = reacoes ?? [];
        const temMinha = (reacoes ?? []).some(r => r.usuarios.some(u => u.usuarioId === usuarioId));
        this.minhaReacao[c.id] = temMinha ? emoji : '';
        this.cdr.detectChanges();
      },
      error: () => this.cdr.detectChanges(),
    });
  }

  onComentarioPaste(event: ClipboardEvent): void {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.type.startsWith('image/')) continue;

      event.preventDefault();
      const file = item.getAsFile();
      if (!file) return;

      this.imagemService.upload(file, this.auth.usuario()?.id).subscribe({
        next: res => document.execCommand('insertHTML', false, criarMarcacaoImagem(res.url, MARCACAO_IMAGEM_COMENTARIO)),
        error: () => {},
      });
      return;
    }
  }

  format(cmd: string, value?: string): void {
    document.execCommand(cmd, false, value);
  }

  onEditorClick(event: MouseEvent): void {
    const imagem = (event.target as HTMLElement).closest('img');
    if (!imagem) return;
    event.preventDefault();
    window.open((imagem as HTMLImageElement).src, '_blank');
  }

  carregarHistorico(): void {
    if (!this.atendimentoId) return;
    this.carregandoHistorico = true;
    this.carregandoHistoricoSub?.unsubscribe();
    this.carregandoHistoricoSub = this.historicoService.listar(this.atendimentoId).subscribe({
      next: historico => {
        this.historico = historico ?? [];
        this.carregandoHistorico = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.historico = [];
        this.carregandoHistorico = false;
        this.cdr.detectChanges();
      },
    });
  }

  private carregarReacoes(ids: number[]): void {
    if (!ids.length) return;
    const usuarioId = this.auth.usuario()?.id;
    this.comentarioService.listarReacoesVarias(ids).subscribe({
      next: map => {
        for (const id of ids) {
          const reacoes = map[id] ?? [];
          this.reacoesMap[id] = reacoes;
          if (usuarioId) {
            const minha = reacoes.find(r => r.usuarios.some(u => u.usuarioId === usuarioId));
            this.minhaReacao[id] = minha ? minha.emoji : '';
          }
        }
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }
}
