import { Component, ElementRef, HostListener, Inject, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { PrioridadeTarefa, StatusTarefa, Projeto, QuadroConfiguracao, ProjetoMembro, ColegioRef } from '../core/models';
import { ProjetoService } from '../features/projetos/projeto.service';
import { QuadroConfiguracaoService } from '../features/projetos/quadro-configuracao.service';
import { ColegioSelectComponent } from './colegio-select/colegio-select';
import { CategoriaSelectComponent } from '../features/categorias/categoria-select';
import { toDateTimeLocal, toUtcIso } from '../core/utils/date.util';
import { AuthService } from '../core/services/auth.service';
import { membrosEfetivos } from '../core/utils/projeto.util';
import { ImagemService } from '../core/services/imagem.service';
import { criarMarcacaoImagem, prepararHtmlImagens, MARCACAO_IMAGEM_DESCRICAO } from '../core/utils/comentario-imagem.util';

const PRIORIDADE_ICONES: Record<number, string> = {
  [PrioridadeTarefa.Baixa]: 'arrow_downward',
  [PrioridadeTarefa.Media]: 'drag_handle',
  [PrioridadeTarefa.Alta]: 'arrow_upward',
  [PrioridadeTarefa.Critica]: 'priority_high',
};

const PRIORIDADE_LABELS: Record<number, string> = {
  [PrioridadeTarefa.Baixa]: 'Baixa',
  [PrioridadeTarefa.Media]: 'Media',
  [PrioridadeTarefa.Alta]: 'Alta',
  [PrioridadeTarefa.Critica]: 'Critica',
};

@Component({
  selector: 'app-global-task-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, MatMenuModule, ColegioSelectComponent, CategoriaSelectComponent],
  templateUrl: './global-task-dialog.html',
  styleUrl: './global-task-dialog.scss',
})
export class GlobalTaskDialogComponent {
  form: FormGroup;
  projetos: Projeto[] = [];
  colunas: QuadroConfiguracao[] = [];
  membros: ProjetoMembro[] = [];
  private statusSelecionado: StatusTarefa | null = null;
  @ViewChild('descricaoEditor') descricaoEditor?: ElementRef<HTMLElement>;
  imagemAmpliada: string | null = null;
  inserindoImagem = false;
  private selecaoDescricao: Range | null = null;

  prioridades = [
    { value: PrioridadeTarefa.Baixa, label: 'Baixa' },
    { value: PrioridadeTarefa.Media, label: 'Media' },
    { value: PrioridadeTarefa.Alta, label: 'Alta' },
    { value: PrioridadeTarefa.Critica, label: 'Critica' },
  ];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<GlobalTaskDialogComponent>,
    private projetoService: ProjetoService,
    private quadroService: QuadroConfiguracaoService,
    private imagemService: ImagemService,
    public auth: AuthService,
    @Inject(MAT_DIALOG_DATA) public data: { criadorId: number; projetoId?: number; status?: StatusTarefa; projeto?: Projeto; colunas?: QuadroConfiguracao[]; colegio?: ColegioRef | null; contatoNome?: string | null; responsavelIds?: number[] },
  ) {
    const responsaveisIniciais = (this.data.responsavelIds && this.data.responsavelIds.length)
      ? this.data.responsavelIds
      : [this.data.criadorId];
    this.form = this.fb.group({
      projetoId: [this.data.projetoId ?? null, Validators.required],
      titulo: ['', [Validators.required, Validators.maxLength(300)]],
      descricao: ['', Validators.maxLength(5000)],
      prioridade: [PrioridadeTarefa.Media, Validators.required],
      tipo: [1, Validators.required],
      responsavelIds: [responsaveisIniciais],
      colegio: [this.data.colegio ?? null],
      contatoNome: [this.data.contatoNome ?? ''],
      dataEntrega: [this.dataEntregaPadrao()],
    });

    if (this.data.projetoId != null) {
      if (this.data.projeto) {
        this.projetos = [this.data.projeto];
        this.membros = this.montarMembros(this.data.projeto);
        if (this.data.responsavelIds && this.data.responsavelIds.length) {
          this.form.patchValue({ responsavelIds: this.data.responsavelIds });
        }
      }
      if (this.data.colunas) {
        this.colunas = this.data.colunas;
      }

      const status = this.data.status != null
        ? (this.colunas.find(c => c.status === this.data.status) ?? this.colunas.find(c => c.visivel))?.status ?? this.data.status
        : this.colunas.find(c => c.visivel)?.status;
      this.statusSelecionado = status ?? StatusTarefa.Fazer;

      this.projetoService.listar().subscribe(p => this.projetos = p);
    } else {
      this.projetoService.listar().subscribe(p => this.projetos = p);
    }
  }

  onProjetoChange(projetoId: number, statusPreferido?: StatusTarefa) {
    this.colunas = [];
    this.membros = [];
    this.statusSelecionado = null;

    this.projetoService.obter(projetoId).subscribe(projeto => {
      this.membros = this.montarMembros(projeto);
      // patchValue após membros populados para que o mat-select renderize a seleção corretamente
      this.form.patchValue({ responsavelIds: [this.data.criadorId] });
    });

    this.quadroService.listarPorProjeto(projetoId).subscribe(colunas => {
      this.colunas = colunas;
      const alvo = statusPreferido != null
        ? colunas.find(c => c.status === statusPreferido)
        : colunas.find(c => c.visivel);
      this.statusSelecionado = alvo?.status ?? StatusTarefa.Fazer;
    });
  }

  salvar() {
    this.form.patchValue({ descricao: prepararHtmlImagens(this.descricaoEditor?.nativeElement ?? null, MARCACAO_IMAGEM_DESCRICAO) });
    if (this.form.invalid) return;
    const colegio: ColegioRef | null = this.form.value.colegio || null;
    this.dialogRef.close({
      ...this.form.value,
      status: this.statusSelecionado ?? StatusTarefa.Fazer,
      dataEntrega: toUtcIso(this.form.value.dataEntrega),
      sprintId: undefined,
      criadorId: this.data.criadorId,
      colegioId: colegio?.id ?? null,
      colegioNome: colegio?.nome ?? null,
      colegio: undefined,
    });
  }

  nomeProjetoFixado(): string {
    if (this.data.projeto?.nome) return this.data.projeto.nome;
    return this.projetos.find(p => p.id === this.data.projetoId)?.nome || '';
  }

  format(cmd: string, value?: string) {
    document.execCommand(cmd, false, value);
  }

  salvarSelecaoEditor() {
    const editor = this.descricaoEditor?.nativeElement;
    const selecao = window.getSelection();
    if (!editor || !selecao || selecao.rangeCount === 0) return;

    const range = selecao.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) this.selecaoDescricao = range.cloneRange();
  }

  private restaurarSelecao() {
    const editor = this.descricaoEditor?.nativeElement;
    const selecao = window.getSelection();
    if (!editor || !selecao) return;

    editor.focus();
    if (this.selecaoDescricao && editor.contains(this.selecaoDescricao.commonAncestorContainer)) {
      selecao.removeAllRanges();
      selecao.addRange(this.selecaoDescricao);
    }
  }

  private inserirHtml(html: string) {
    this.restaurarSelecao();
    document.execCommand('insertHTML', false, html);
    this.salvarSelecaoEditor();
  }

  inserirLink() {
    this.restaurarSelecao();
    const texto = window.getSelection()?.toString().trim() ?? '';
    if (!texto) return;

    // O texto selecionado ja e o proprio link: nao abre dialog pedindo a URL.
    const url = /^[a-z][a-z0-9+.-]*:/i.test(texto) || texto.includes(' ')
      ? texto
      : `https://${texto}`;
    document.execCommand('createLink', false, url);
  }

  inserirCodigo() {
    this.restaurarSelecao();
    const selecao = window.getSelection();
    if (!selecao || selecao.rangeCount === 0) return;

    const range = selecao.getRangeAt(0);
    const codigo = document.createElement('code');
    codigo.className = 'descricao-codigo';
    codigo.textContent = range.toString() || 'codigo';
    range.deleteContents();
    range.insertNode(codigo);
  }

  onDescricaoPaste(event: ClipboardEvent) {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.type.startsWith('image/')) continue;

      event.preventDefault();
      const file = item.getAsFile();
      if (file) this.enviarImagem(file);
      return;
    }

    // Codigo copiado de editores (VS Code etc.) vem com fontes monospace inline, que o
    // sanitizer remove ao renderizar a descricao salva. Guarda como <pre> para manter o visual.
    const html = event.clipboardData?.getData('text/html') ?? '';
    const texto = event.clipboardData?.getData('text/plain') ?? '';
    if (texto.trim() && this.pareceCodigo(html)) {
      event.preventDefault();
      const codigo = texto.replace(/\s+$/, '');
      this.inserirHtml(`<pre>${this.escaparHtml(codigo)}</pre><p><br></p>`);
    }
  }

  private pareceCodigo(html: string): boolean {
    if (!html) return false;
    return /<pre[\s>]/i.test(html) || /font-family:[^;"']*(monospace|menlo|consolas|courier)/i.test(html);
  }

  private escaparHtml(texto: string): string {
    return texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  onImagemSelecionada(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.enviarImagem(file);
  }

  private enviarImagem(file: File) {
    this.inserindoImagem = true;
    this.imagemService.upload(file, this.auth.usuario()?.id).subscribe({
      next: res => {
        this.inserindoImagem = false;
        this.inserirHtml(criarMarcacaoImagem(res.url, MARCACAO_IMAGEM_DESCRICAO));
      },
      error: () => {
        this.inserindoImagem = false;
      },
    });
  }

  onEditorClick(event: MouseEvent) {
    const imagem = (event.target as HTMLElement).closest('img');
    if (!imagem) return;
    event.preventDefault();
    this.imagemAmpliada = (imagem as HTMLImageElement).src;
  }

  @HostListener('click', ['$event'])
  removerImagemDescricao(event: MouseEvent) {
    const botao = (event.target as HTMLElement).closest('.descricao-imagem-remover');
    if (!botao) return;
    event.preventDefault();
    event.stopPropagation();
    botao.closest('.descricao-imagem-pendente')?.remove();
  }

  private montarMembros(projeto: Projeto): ProjetoMembro[] {
    return membrosEfetivos(projeto, this.auth.usuario());
  }

  private dataEntregaPadrao(): string {
    const agoraMais48h = new Date(Date.now() + 48 * 60 * 60 * 1000);
    return toDateTimeLocal(agoraMais48h.toISOString());
  }

  fechar() {
    this.dialogRef.close();
  }

  prioridadeAtual(): PrioridadeTarefa {
    return this.form.get('prioridade')?.value ?? PrioridadeTarefa.Media;
  }

  prioridadeLabel(p: PrioridadeTarefa): string {
    return PRIORIDADE_LABELS[p] || 'Media';
  }

  prioridadeIcone(p: PrioridadeTarefa): string {
    return PRIORIDADE_ICONES[p] || 'drag_handle';
  }
}
