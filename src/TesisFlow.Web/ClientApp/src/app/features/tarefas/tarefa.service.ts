import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { Tarefa, TarefaSave, TarefaMove, StatusTarefa, PrioridadeTarefa, ChecklistItem } from '../../core/models';

@Injectable({ providedIn: 'root' })
export class TarefaService {
  private readonly _tarefaCriada = new Subject<Tarefa>();
  /** Emite toda tarefa criada (de qualquer tela) para o kanban/dashboard atualizarem sem reload. */
  readonly tarefaCriada$ = this._tarefaCriada.asObservable();

  constructor(private api: ApiService) {}

  listarChecklist(tarefaId: number): Observable<ChecklistItem[]> {
    return this.api.get<ChecklistItem[]>(`checklist/tarefa/${tarefaId}`);
  }

  criarChecklistItem(tarefaId: number, texto: string): Observable<ChecklistItem> {
    return this.api.post<ChecklistItem>(`checklist/tarefa/${tarefaId}`, { texto });
  }

  atualizarChecklistItem(id: number, dto: { texto?: string; concluido?: boolean; ordem?: number }): Observable<void> {
    return this.api.put<void>(`checklist/${id}`, dto);
  }

  excluirChecklistItem(id: number): Observable<void> {
    return this.api.delete<void>(`checklist/${id}`);
  }

  listarPorProjeto(projetoId: number): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>(`Tarefas/projeto/${projetoId}`);
  }

  obter(id: number): Observable<Tarefa> {
    return this.api.get<Tarefa>(`Tarefas/${id}`);
  }

  obterPorChave(chave: string): Observable<Tarefa> {
    return this.api.get<Tarefa>(`Tarefas/chave/${encodeURIComponent(chave)}`);
  }

  listarPorSprint(sprintId: number): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>(`Tarefas/sprint/${sprintId}`);
  }

  listarPorResponsavel(): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>('Tarefas/responsavel');
  }

  listarDashboard(): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>('Tarefas/dashboard');
  }

  listarMeuDia(): Observable<number[]> {
    return this.api.get<number[]>('Tarefas/meu-dia');
  }

  listarMeuDiaTarefas(): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>('Tarefas/meu-dia/tarefas');
  }

  listarLixeira(): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>('Tarefas/lixeira');
  }

  restaurar(id: number): Observable<Tarefa> {
    return this.api.post<Tarefa>(`Tarefas/${id}/restaurar`, {});
  }

  excluirDefinitivamente(id: number): Observable<void> {
    return this.api.delete<void>(`Tarefas/${id}/definitivo`);
  }

  alternarMeuDia(tarefaId: number, usuarioId: number): Observable<{ ativo: boolean }> {
    return this.api.put<{ ativo: boolean }>('Tarefas/meu-dia/toggle', { tarefaId, usuarioId });
  }

  criar(dto: TarefaSave): Observable<Tarefa> {
    return this.api.post<Tarefa>('Tarefas', dto).pipe(tap(tarefa => this._tarefaCriada.next(tarefa)));
  }

  atualizar(id: number, dto: TarefaSave): Observable<Tarefa> {
    return this.api.put<Tarefa>(`Tarefas/${id}`, dto);
  }

  mover(dto: TarefaMove): Observable<void> {
    return this.api.put<void>('Tarefas/mover', dto);
  }

  reordenar(itens: TarefaMove[]): Observable<void> {
    return this.api.put<void>('Tarefas/reordenar', itens);
  }

  alterarStatusEmMassa(ids: number[], status: StatusTarefa, usuarioId?: number): Observable<void> {
    return this.api.put<void>('Tarefas/em-massa/status', { ids, valor: status, usuarioId });
  }

  alterarPrioridadeEmMassa(ids: number[], prioridade: PrioridadeTarefa, usuarioId?: number): Observable<void> {
    return this.api.put<void>('Tarefas/em-massa/prioridade', { ids, valor: prioridade, usuarioId });
  }

  alterarDataEntregaEmMassa(ids: number[], dataEntrega: string | null, usuarioId?: number): Observable<void> {
    return this.api.put<void>('Tarefas/em-massa/data-entrega', { ids, dataEntrega, usuarioId });
  }

  listarSubtarefas(id: number): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>(`Tarefas/${id}/subtarefas`);
  }

  duplicar(id: number, titulo: string): Observable<Tarefa> {
    return this.api.post<Tarefa>(`Tarefas/${id}/duplicar`, { titulo });
  }

  excluirEmMassa(ids: number[]): Observable<void> {
    return this.api.post<void>('Tarefas/em-massa/excluir', { ids });
  }

  buscar(termo: string): Observable<Tarefa[]> {
    return this.api.get<Tarefa[]>(`Tarefas/buscar?termo=${encodeURIComponent(termo)}`);
  }

  excluir(id: number): Observable<void> {
    return this.api.delete<void>(`Tarefas/${id}`);
  }
}
