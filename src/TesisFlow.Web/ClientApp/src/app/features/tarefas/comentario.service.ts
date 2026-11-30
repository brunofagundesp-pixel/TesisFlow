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

  listar(tarefaId: number, skip = 0, take = 10): Observable<{ comentarios: Comentario[]; temMais: boolean }> {
    return this.api.get<{ comentarios: Comentario[]; temMais: boolean }>(`Comentarios/tarefa/${tarefaId}?skip=${skip}&take=${take}`);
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

export interface ComentarioRecente {
  id: number;
  texto: string;
  tarefaId: number;
  usuarioId: number;
  usuarioNome: string;
  dataCriacao: string;
  tarefaChave?: string;
  tarefaTitulo: string;
  projetoNome: string;
  projetoId: number;
  membros: { usuarioId: number; usuarioNome: string; usuarioFoto?: string }[];
}
