import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { Comentario, ComentarioSave, Reacao, ReacaoSave } from '../../core/models';

@Injectable({ providedIn: 'root' })
export class ComentarioService {
  constructor(private api: ApiService) {}

  listarRecentes(take = 8): Observable<ComentarioRecente[]> {
    return this.api.get<ComentarioRecente[]>(`Comentarios/recentes?take=${take}`);
  }

  caixaDeEntrada(opcoes: CaixaEntradaOpcoes = {}): Observable<CaixaEntradaComentarios> {
    const params = new URLSearchParams();
    params.set('skip', String(opcoes.skip ?? 0));
    params.set('take', String(opcoes.take ?? 20));
    if (opcoes.interacao) params.set('interacao', opcoes.interacao);
    if (opcoes.tarefa) params.set('tarefa', opcoes.tarefa);
    if (opcoes.escola && opcoes.escola.length) opcoes.escola.forEach(v => params.append('escola', v));
    if (opcoes.responsavel && opcoes.responsavel.length) opcoes.responsavel.forEach(v => params.append('responsavel', String(v)));
    if (opcoes.autor && opcoes.autor.length) opcoes.autor.forEach(v => params.append('autor', String(v)));
    if (opcoes.busca) params.set('busca', opcoes.busca);
    return this.api.get<CaixaEntradaComentarios>(`Comentarios/caixa-de-entrada?${params.toString()}`);
  }

  opcoesFiltroCaixa(): Observable<{ escolas: string[]; responsaveis: { usuarioId: number; nome: string }[]; autores: { usuarioId: number; nome: string }[] }> {
    return this.api.get<{ escolas: string[]; responsaveis: { usuarioId: number; nome: string }[]; autores: { usuarioId: number; nome: string }[] }>(`Comentarios/caixa-de-entrada/opcoes-filtro`);
  }

  listar(tarefaId: number, skip = 0, take = 10): Observable<{ comentarios: Comentario[]; temMais: boolean }> {
    return this.api.get<{ comentarios: Comentario[]; temMais: boolean }>(`Comentarios/tarefa/${tarefaId}?skip=${skip}&take=${take}`);
  }

  listarPorAtendimento(atendimentoId: number, skip = 0, take = 10): Observable<{ comentarios: Comentario[]; temMais: boolean }> {
    return this.api.get<{ comentarios: Comentario[]; temMais: boolean }>(`Comentarios/atendimento/${atendimentoId}?skip=${skip}&take=${take}`);
  }

  marcarVisualizados(comentarioIds: number[]): Observable<void> {
    return this.api.post<void>('Comentarios/visualizacoes', { comentarioIds });
  }

  criar(dto: ComentarioSave): Observable<Comentario> {
    return this.api.post<Comentario>('Comentarios', dto);
  }

  atualizar(id: number, dto: ComentarioSave): Observable<Comentario> {
    return this.api.put<Comentario>(`Comentarios/${id}`, dto);
  }

  excluir(id: number, usuarioId: number): Observable<void> {
    return this.api.delete<void>(`Comentarios/${id}?usuarioId=${usuarioId}`);
  }

  reagir(comentarioId: number, dto: ReacaoSave): Observable<Reacao[]> {
    return this.api.post<Reacao[]>(`Comentarios/${comentarioId}/reacoes`, dto);
  }

  listarReacoes(comentarioId: number): Observable<Reacao[]> {
    return this.api.get<Reacao[]>(`Comentarios/${comentarioId}/reacoes`);
  }

  listarReacoesVarias(comentarioIds: number[]): Observable<Record<number, Reacao[]>> {
    return this.api.get<Record<number, Reacao[]>>(`Comentarios/reacoes?ids=${comentarioIds.join(',')}`);
  }
}

export type FiltroInteracao = 'mencoes' | 'respostas' | 'aguardando' | 'respondidos';
export type FiltroTarefa = 'recentes' | 'anexos';

export interface CaixaEntradaOpcoes {
  skip?: number;
  take?: number;
  interacao?: FiltroInteracao | null;
  tarefa?: FiltroTarefa | null;
  escola?: string[] | null;
  responsavel?: number[] | null;
  autor?: number[] | null;
  busca?: string | null;
}

export interface CaixaEntradaContagens {
  mencoes: number;
  respostas: number;
  aguardando: number;
  respondidos: number;
  naoVisualizados: number;
  recentes: number;
  comAnexos: number;
  total: number;
}

export interface ComentarioCaixa {
  id: number;
  texto: string;
  tarefaId: number;
  usuarioId: number;
  usuarioNome: string;
  usuarioFoto?: string | null;
  dataCriacao: string;
  comentarioPaiId?: number | null;
  paiTexto?: string | null;
  paiAutorNome?: string | null;
  tarefaChave?: string | null;
  tarefaTitulo: string;
  colegioNome?: string | null;
  projetoNome: string;
  projetoIcone?: string | null;
  projetoCor?: string | null;
  projetoId: number;
  membros: { usuarioId: number; usuarioNome: string; usuarioFoto?: string }[];
  mencionouVoce: boolean;
  respondeuAoSeuComentario: boolean;
  respondi: boolean;
  minhaRespostaData?: string | null;
  visualizado: boolean;
  comentouNaSuaTarefa: boolean;
  temAnexo: boolean;
}

export interface CaixaEntradaComentarios {
  itens: ComentarioCaixa[];
  temMais: boolean;
  contagens: CaixaEntradaContagens;
}

export interface ComentarioRecente {
  id: number;
  texto: string;
  tarefaId: number;
  usuarioId: number;
  usuarioNome: string;
  dataCriacao: string;
  tarefaChave?: string;
  tarefaTitulo: string;
  colegioNome?: string | null;
  projetoNome: string;
  projetoId: number;
  membros: { usuarioId: number; usuarioNome: string; usuarioFoto?: string }[];
}
