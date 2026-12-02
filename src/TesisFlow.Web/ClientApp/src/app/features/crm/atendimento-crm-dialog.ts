import { Component, Inject, OnInit, AfterViewInit, HostListener, ViewChild, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthUrlPipe } from '../../core/auth-url';
import { TextFieldModule } from '@angular/cdk/text-field';
import {
  AtendimentoCrm, AtendimentoCrmPayload, Contato,
  TIPO_INTERACAO_OPTIONS, CANAL_OPTIONS, RESULTADO_OPTIONS,
} from './crm-data';
import { CrmService } from './crm.service';
import { ClienteApiService } from '../clientes/cliente-api.service';
import { ImagemService } from '../../core/services/imagem.service';
import { AuthService } from '../../core/services/auth.service';
import { prepararHtmlImagens, criarMarcacaoImagem, MARCACAO_IMAGEM_DESCRICAO } from '../../core/utils/comentario-imagem.util';
import { Cliente } from '../clientes/clientes-data';
import { normalizarTexto } from '../../core/utils/texto.util';

@Component({
  selector: 'app-atendimento-crm-dialog',
  standalone: true,
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    TextFieldModule,
    FormsModule,
    MatSnackBarModule,
    AuthUrlPipe,
  ],
  templateUrl: './atendimento-crm-dialog.html',
  styleUrl: './atendimento-crm-dialog.scss',
})
export class AtendimentoCrmDialogComponent implements OnInit, AfterViewInit {
  readonly apiUrl = 'http://localhost:5051/api';
  readonly tipoOptions = TIPO_INTERACAO_OPTIONS;
  readonly canalOptions = CANAL_OPTIONS;
  readonly resultadoOptions = RESULTADO_OPTIONS;

  titulo = '';
  descricao = '';
  status = 0;
  tipoInteracao: number | null = null;
  canal: number | null = null;
  resultado: number | null = null;
  contatoId: number | null = null;
  nomeContato = '';
  atendimentoOrigemId: number | null = null;

  proximoContatoData = '';
  proximoContatoHora = '';
  proximoContatoMotivo = '';
  retornoConcluido = false;

  colegioId = 0;
  colegioNome = '';
  escolaFixa = false;

  escolas: Cliente[] = [];
  escolasBusca: Cliente[] = [];
  escolaBusca = '';
  situacoes: string[] = [];
  situacaoFiltro = '';
  mostrarEscolas = false;
  buscandoEscolas = false;
  private buscaTimer: any;
  private buscaSeq = 0;

  contatos: Contato[] = [];

  @ViewChild('descricaoEditor') descricaoEditor?: ElementRef<HTMLElement>;
  imagemAmpliada: string | null = null;
  inserindoImagem = false;
  private selecaoDescricao: Range | null = null;

  arquivosSelecionados: File[] = [];
  anexosExistentes: { id: number; nomeArquivo: string; tamanho: number }[] = [];
  salvandoAnexos = false;

  tiposOpcoes: { id: number; nome: string }[] = [];
  canaisOpcoes: { id: number; nome: string }[] = [];
  resultadosOpcoes: { id: number; nome: string }[] = [];
  tipoTerm = '';
  canalTerm = '';
  resultadoTerm = '';
  tiposFiltrados: { id: number; nome: string }[] = [];
  canaisFiltrados: { id: number; nome: string }[] = [];
  resultadosFiltrados: { id: number; nome: string }[] = [];
  criandoTipo = false;
  criandoCanal = false;
  criandoResultado = false;

  novoContatoAberto = false;
  novoContatoNome = '';
  novoContatoTelefone = '';
  novoContatoEmail = '';
  novoContatoCargo = '';

  salvando = false;

  constructor(
    private dialogRef: MatDialogRef<AtendimentoCrmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { atendimento?: AtendimentoCrm | null; colegioId?: number; colegioNome?: string; origem?: AtendimentoCrm | null },
    private crmService: CrmService,
    private clienteApiService: ClienteApiService,
    private imagemService: ImagemService,
    private auth: AuthService,
    private snackbar: MatSnackBar,
  ) {
    if (data.colegioId) {
      this.escolaFixa = true;
      this.colegioId = data.colegioId;
      this.colegioNome = data.colegioNome || '';
    }

    if (data.atendimento) {
      const a = data.atendimento;
      this.titulo = a.titulo;
      this.descricao = a.descricao;
      this.status = a.status;
      this.tipoInteracao = a.tipoInteracao;
      this.canal = a.canal;
      this.resultado = a.resultado;
      this.contatoId = a.contatoId;
      this.nomeContato = a.nomeContato || '';
      this.proximoContatoData = a.proximoContatoData ? a.proximoContatoData.split('T')[0] : '';
      this.proximoContatoHora = a.proximoContatoHora || '';
      this.proximoContatoMotivo = a.proximoContatoMotivo || '';
      this.retornoConcluido = a.retornoConcluido;
      this.colegioId = a.colegioId;
      this.colegioNome = a.colegioNome;
      this.escolaFixa = true;
    }

    if (data.origem) {
      const o = data.origem;
      this.escolaFixa = true;
      this.colegioId = o.colegioId;
      this.colegioNome = o.colegioNome;
      this.contatoId = o.contatoId;
      this.nomeContato = o.nomeContato || '';
      this.atendimentoOrigemId = o.id;
      this.tipoInteracao = 1;
    }
  }

  ngOnInit(): void {
    if (!this.escolaFixa) {
      this.clienteApiService.listarSituacoes().subscribe({
        next: (sits) => this.situacoes = sits,
        error: () => this.situacoes = [],
      });
      this.carregarEscolasPorSituacao();
    }

    if (this.colegioId) this.carregarContatos();

    this.crmService.listarOpcoesCrm('TipoInteracao').subscribe({
      next: (o) => { this.tiposOpcoes = o; this.tiposFiltrados = o; this.syncTermos(); },
      error: () => { this.tiposOpcoes = []; this.tiposFiltrados = []; },
    });
    this.crmService.listarOpcoesCrm('Canal').subscribe({
      next: (o) => { this.canaisOpcoes = o; this.canaisFiltrados = o; this.syncTermos(); },
      error: () => { this.canaisOpcoes = []; this.canaisFiltrados = []; },
    });
    this.crmService.listarOpcoesCrm('ResultadoContato').subscribe({
      next: (o) => { this.resultadosOpcoes = o; this.resultadosFiltrados = o; this.syncTermos(); },
      error: () => { this.resultadosOpcoes = []; this.resultadosFiltrados = []; },
    });
  }

  ngAfterViewInit(): void {
    if (this.descricaoEditor?.nativeElement) {
      this.descricaoEditor.nativeElement.innerHTML = this.descricao || '';
    }
    if (this.data.atendimento?.id) {
      this.crmService.listarAnexosAtendimento(this.data.atendimento.id).subscribe({
        next: (a) => this.anexosExistentes = a,
        error: () => this.anexosExistentes = [],
      });
    }
  }

  syncTermos(): void {
    const t = this.tiposOpcoes.find(o => o.id === this.tipoInteracao);
    if (t) this.tipoTerm = t.nome;
    const c = this.canaisOpcoes.find(o => o.id === this.canal);
    if (c) this.canalTerm = c.nome;
    const r = this.resultadosOpcoes.find(o => o.id === this.resultado);
    if (r) this.resultadoTerm = r.nome;
  }

  carregarEscolasPorSituacao(): void {
    const situacao = this.situacaoFiltro === '' ? undefined : this.situacaoFiltro;
    this.clienteApiService.listarPaginado({ situacao, busca: '' }, 30, 0).subscribe({
      next: (res) => this.escolas = res.items || [],
      error: () => this.escolas = [],
    });
  }

  onSituacaoChange(): void {
    this.escolaBusca = '';
    this.escolasBusca = [];
    this.carregarEscolasPorSituacao();
  }

  get escolasFiltradas(): Cliente[] {
    const t = normalizarTexto(this.escolaBusca);
    if (!t) return this.escolas.slice(0, 30);
    const locais = this.escolas
      .filter(e => normalizarTexto(e.nome).includes(t) || normalizarTexto(e.apelido).includes(t));
    const ids = new Set(locais.map(e => e.id));
    const remotos = this.escolasBusca.filter(e => !ids.has(e.id));
    return [...locais, ...remotos].slice(0, 30);
  }

  onEscolaBuscaChange(): void {
    clearTimeout(this.buscaTimer);
    const t = this.escolaBusca.trim();
    if (t.length < 2) {
      this.escolasBusca = [];
      this.buscandoEscolas = false;
      return;
    }
    this.buscandoEscolas = true;
    const seq = ++this.buscaSeq;
    this.buscaTimer = setTimeout(() => {
      const situacao = this.situacaoFiltro === '' ? undefined : this.situacaoFiltro;
      this.clienteApiService.listarPaginado({ busca: t, situacao }, 30, 0).subscribe({
        next: (res) => {
          if (seq !== this.buscaSeq) return;
          this.escolasBusca = res.items || [];
          this.buscandoEscolas = false;
        },
        error: () => {
          if (seq === this.buscaSeq) {
            this.escolasBusca = [];
            this.buscandoEscolas = false;
          }
        },
      });
    }, 300);
  }

  selecionarEscola(c: Cliente): void {
    this.colegioId = c.id;
    this.colegioNome = c.nome;
    this.escolaBusca = '';
    this.mostrarEscolas = false;
    this.contatoId = null;
    this.nomeContato = '';
    this.contatos = [];
    this.carregarContatos();
  }

  carregarContatos(): void {
    if (!this.colegioId) return;
    this.crmService.listarContatos(this.colegioId).subscribe({
      next: (contatos) => this.contatos = contatos,
      error: () => this.contatos = [],
    });
  }

  onContatoChange(): void {
    const c = this.contatos.find(x => x.id === this.contatoId);
    this.nomeContato = c ? c.nome : '';
  }

  onTipoInput(valor: string): void {
    this.tipoTerm = valor;
    const q = normalizarTexto(valor);
    this.tiposFiltrados = this.tiposOpcoes.filter(o => !q || normalizarTexto(o.nome).includes(q));
    if (!valor.trim()) this.tipoInteracao = null;
  }
  onTipoSelecionar(o: { id: number; nome: string }): void {
    this.tipoInteracao = o.id;
    this.tipoTerm = o.nome;
  }
  criarTipo(): void {
    const nome = this.tipoTerm.trim();
    if (!nome || this.criandoTipo) return;
    this.criandoTipo = true;
    this.crmService.criarOpcaoCrm('TipoInteracao', nome).subscribe({
      next: (o) => {
        this.tiposOpcoes = [...this.tiposOpcoes, o];
        this.tiposFiltrados = this.tiposOpcoes;
        this.tipoInteracao = o.id;
        this.tipoTerm = o.nome;
        this.criandoTipo = false;
      },
      error: () => { this.criandoTipo = false; this.snackbar.open('Não foi possível criar.', 'OK', { duration: 4000 }); },
    });
  }

  onCanalInput(valor: string): void {
    this.canalTerm = valor;
    const q = normalizarTexto(valor);
    this.canaisFiltrados = this.canaisOpcoes.filter(o => !q || normalizarTexto(o.nome).includes(q));
    if (!valor.trim()) this.canal = null;
  }
  onCanalSelecionar(o: { id: number; nome: string }): void {
    this.canal = o.id;
    this.canalTerm = o.nome;
  }
  criarCanal(): void {
    const nome = this.canalTerm.trim();
    if (!nome || this.criandoCanal) return;
    this.criandoCanal = true;
    this.crmService.criarOpcaoCrm('Canal', nome).subscribe({
      next: (o) => {
        this.canaisOpcoes = [...this.canaisOpcoes, o];
        this.canaisFiltrados = this.canaisOpcoes;
        this.canal = o.id;
        this.canalTerm = o.nome;
        this.criandoCanal = false;
      },
      error: () => { this.criandoCanal = false; this.snackbar.open('Não foi possível criar.', 'OK', { duration: 4000 }); },
    });
  }

  onResultadoInput(valor: string): void {
    this.resultadoTerm = valor;
    const q = normalizarTexto(valor);
    this.resultadosFiltrados = this.resultadosOpcoes.filter(o => !q || normalizarTexto(o.nome).includes(q));
    if (!valor.trim()) this.resultado = null;
  }
  onResultadoSelecionar(o: { id: number; nome: string }): void {
    this.resultado = o.id;
    this.resultadoTerm = o.nome;
  }
  criarResultado(): void {
    const nome = this.resultadoTerm.trim();
    if (!nome || this.criandoResultado) return;
    this.criandoResultado = true;
    this.crmService.criarOpcaoCrm('ResultadoContato', nome).subscribe({
      next: (o) => {
        this.resultadosOpcoes = [...this.resultadosOpcoes, o];
        this.resultadosFiltrados = this.resultadosOpcoes;
        this.resultado = o.id;
        this.resultadoTerm = o.nome;
        this.criandoResultado = false;
      },
      error: () => { this.criandoResultado = false; this.snackbar.open('Não foi possível criar.', 'OK', { duration: 4000 }); },
    });
  }

  abrirNovoContato(): void {
    this.novoContatoAberto = true;
    this.novoContatoNome = '';
    this.novoContatoTelefone = '';
    this.novoContatoEmail = '';
    this.novoContatoCargo = '';
  }

  cancelarNovoContato(): void {
    this.novoContatoAberto = false;
  }

  salvarNovoContato(): void {
    if (!this.colegioId || !this.novoContatoNome.trim()) return;

    this.crmService.criarContato({
      colegioId: this.colegioId,
      nome: this.novoContatoNome.trim(),
      telefone: this.novoContatoTelefone.trim() || null,
      email: this.novoContatoEmail.trim() || null,
      cargo: this.novoContatoCargo.trim() || null,
    }).subscribe({
      next: (c) => {
        this.contatos = [...this.contatos, c];
        this.contatoId = c.id;
        this.nomeContato = c.nome;
        this.novoContatoAberto = false;
      },
      error: () => this.snackbar.open('Não foi possível salvar o contato.', 'OK', { duration: 4000 }),
    });
  }

  get tituloDialog(): string {
    if (this.data.atendimento) return 'Editar atendimento';
    if (this.data.origem) return 'Registrar novo atendimento';
    return 'Novo atendimento';
  }

  salvar(): void {
    if (!this.titulo.trim()) {
      this.snackbar.open('Informe o título do atendimento.', 'OK', { duration: 4000 });
      return;
    }
    if (!this.colegioId) {
      this.snackbar.open('Selecione a escola.', 'OK', { duration: 4000 });
      return;
    }

    this.descricao = prepararHtmlImagens(this.descricaoEditor?.nativeElement ?? null, MARCACAO_IMAGEM_DESCRICAO);

    const proximoContatoData = this.proximoContatoData
      ? new Date(this.proximoContatoData + 'T00:00:00').toISOString()
      : null;

    const payload: AtendimentoCrmPayload = {
      colegioId: this.colegioId,
      colegioNome: this.colegioNome,
      titulo: this.titulo.trim(),
      descricao: this.descricao.trim(),
      status: this.status,
      nomeContato: this.nomeContato || null,
      tipoInteracao: this.tipoInteracao,
      canal: this.canal,
      resultado: this.resultado,
      contatoId: this.contatoId,
      atendimentoOrigemId: this.atendimentoOrigemId,
      proximoContatoData,
      proximoContatoHora: this.proximoContatoHora || null,
      proximoContatoMotivo: this.proximoContatoMotivo.trim() || null,
      retornoConcluido: this.retornoConcluido,
    };

    this.salvando = true;
    const req = this.data.atendimento
      ? this.crmService.atualizar(this.data.atendimento.id, payload)
      : this.crmService.criar(payload);

    req.subscribe({
      next: (res) => {
        const atendimentoId = (res as any)?.id;
        if (atendimentoId && this.arquivosSelecionados.length) {
          this.salvandoAnexos = true;
          let pendentes = this.arquivosSelecionados.length;
          for (const f of this.arquivosSelecionados) {
            this.crmService.uploadAnexoAtendimento(atendimentoId, f).subscribe({
              next: () => { if (--pendentes === 0) { this.salvandoAnexos = false; this.salvando = false; this.dialogRef.close(res); } },
              error: () => { if (--pendentes === 0) { this.salvandoAnexos = false; this.salvando = false; this.dialogRef.close(res); } },
            });
          }
        } else {
          this.salvando = false;
          this.dialogRef.close(res);
        }
      },
      error: () => {
        this.salvando = false;
        this.snackbar.open('Não foi possível salvar o atendimento.', 'OK', { duration: 4000 });
      },
    });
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
    const url = /^[a-z][a-z0-9+.-]*:/i.test(texto) || texto.includes(' ')
      ? texto
      : `https://${texto}`;
    document.execCommand('createLink', false, url);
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
      error: () => { this.inserindoImagem = false; },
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

  onArquivoSelecionado(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (files) {
      for (let i = 0; i < files.length; i++) this.arquivosSelecionados.push(files[i]);
    }
    input.value = '';
  }

  removerArquivo(idx: number) {
    this.arquivosSelecionados.splice(idx, 1);
  }

  excluirAnexoExistente(id: number) {
    this.crmService.excluirAnexoAtendimento(id).subscribe({
      next: () => this.anexosExistentes = this.anexosExistentes.filter(a => a.id !== id),
      error: () => this.snackbar.open('Não foi possível excluir anexo.', 'OK', { duration: 4000 }),
    });
  }

  fechar(): void {
    this.dialogRef.close();
  }

  @HostListener('document:click', ['$event'])
  fecharDropdown(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.escola-selector')) {
      this.mostrarEscolas = false;
    }
  }
}
