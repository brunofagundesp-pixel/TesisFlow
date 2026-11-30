import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { Projeto, ProjetoSave } from '../../core/models';

@Injectable({ providedIn: 'root' })
export class ProjetoService {
  constructor(private api: ApiService) {}

  listar(): Observable<Projeto[]> {
    return this.api.get<Projeto[]>('Projetos');
  }

  obter(id: number): Observable<Projeto> {
    return this.api.get<Projeto>(`Projetos/${id}`);
  }

  criar(dto: ProjetoSave): Observable<Projeto> {
    return this.api.post<Projeto>('Projetos', dto);
  }

  atualizar(id: number, dto: ProjetoSave): Observable<Projeto> {
    return this.api.put<Projeto>(`Projetos/${id}`, dto);
  }

  excluir(id: number): Observable<void> {
    return this.api.delete<void>(`Projetos/${id}`);
  }

  convidarMembro(projetoId: number, email: string): Observable<void> {
    return this.api.post<void>(`Projetos/${projetoId}/membros`, { email });
  }

  convidarMembros(projetoId: number, usuarioIds: number[]): Observable<{ convidados: number }> {
    return this.api.post<{ convidados: number }>(`Projetos/${projetoId}/membros/lote`, { usuarioIds });
  }

  aceitarConvite(projetoId: number, usuarioId: number): Observable<void> {
    return this.api.put<void>(`Projetos/${projetoId}/membros/aceitar`, { usuarioId });
  }

  recusarConvite(projetoId: number, usuarioId: number): Observable<void> {
    return this.api.put<void>(`Projetos/${projetoId}/membros/recusar`, { usuarioId });
  }
}
