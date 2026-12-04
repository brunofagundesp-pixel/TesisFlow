import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface HistoricoAtendimento {
  id: number;
  atendimentoId: number;
  campo: string;
  valorAntigo?: string | null;
  valorNovo?: string | null;
  usuarioId: number;
  usuarioNome: string;
  dataCriacao: string;
}

export interface HistoricoAtendimentoEvento {
  atendimentoId: number;
  campo: string;
  valorAntigo?: string | null;
  valorNovo?: string | null;
  usuarioId: number;
}

@Injectable({ providedIn: 'root' })
export class HistoricoAtendimentoService {
  constructor(private api: ApiService) {}

  listar(atendimentoId: number): Observable<HistoricoAtendimento[]> {
    return this.api.get<HistoricoAtendimento[]>(`HistoricoAtendimentos/atendimento/${atendimentoId}`);
  }

  registrar(eventos: HistoricoAtendimentoEvento[]): Observable<void> {
    return this.api.post<void>('HistoricoAtendimentos', eventos);
  }
}
