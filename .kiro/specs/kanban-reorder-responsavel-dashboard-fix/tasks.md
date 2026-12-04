# Implementation Plan

- [ ] 1. Write bug condition exploration tests (BEFORE implementing any fix)
  - **Property 1: Bug Condition** - Cross-Column Move Missing Task / Premature Patch / Dashboard Over-fetch
  - **CRITICAL**: These tests MUST FAIL on unfixed code — failure confirms the bugs exist
  - **DO NOT attempt to fix the tests or the code when they fail**
  - **NOTE**: These tests encode the expected behavior — they validate the fix when they pass after implementation
  - **GOAL**: Surface counterexamples demonstrating each bug on unfixed code
  - **Scoped PBT Approach**: Scope each property to its concrete failing case(s) for reproducibility

  **Bug 1 — Kanban cross-column move (`kanban.ts`)**
  - **isBugCondition_1**: `previousContainer !== container AND movedTask.ordem === event.currentIndex`
  - Scope to two concrete cases: (a) card dragged to an empty column (`movedTask.ordem = 0`, `currentIndex = 0`); (b) card with `ordem = 2` dragged to index 2 in a different column
  - Assert that `reordenar` payload (the `itens` array from `soltar`) contains an entry matching `{ id: movedTask.id, status: novoStatus }`
  - Run against unfixed `coletarOrdens` — expect assertion to FAIL (task absent from payload)
  - Document counterexamples found (e.g., "payload has 0 items for empty column drop")

  **Bug 2 — Default assignee not shown (`global-task-dialog.ts`)**
  - **isBugCondition_2**: `form.patchValue` called while `this.membros.length === 0`
  - Spy on `form.patchValue`; capture `this.membros.length` at the moment it fires
  - Assert `this.membros.length > 0` at patch time
  - Run against unfixed `onProjetoChange` — expect assertion to FAIL (`membros.length = 0` at patch time)
  - Document counterexample: "patchValue fires with membros=[] after selecting any project"

  **Bug 3 — Dashboard over-fetches (`ObterPorResponsavelAsync`)**
  - **isBugCondition_3**: result includes tasks with `Status IN (Feito, Cancelado)`
  - Seed an in-memory EF Core context with tasks of mixed statuses (Backlog, Fazer, Feito, Cancelado)
  - Assert `ObterPorResponsavelAsync` returns no tasks with `Status = Feito` and no tasks with `Status = Cancelado`
  - Run against unfixed query — expect assertion to FAIL (finished tasks present in result)
  - Document counterexample: "response contains N tasks with Status=Feito"

  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 3.1, 3.2_

- [ ] 2. Write preservation property tests (BEFORE implementing any fix)
  - **Property 2: Preservation** - Same-Column Reorder / Board-Context Dialog / Active Task Set
  - **IMPORTANT**: Follow observation-first methodology — run unfixed code with non-buggy inputs, observe outputs, write tests that assert those outputs
  - Run all tests on UNFIXED code
  - **EXPECTED OUTCOME**: All preservation tests PASS (confirms baseline behavior to protect)

  **Preservation 1 — Same-column reorder (Bug 1)**
  - Non-bug condition: `previousContainer === container`
  - Observe: for a column of tasks with arbitrary `ordem` values, a same-column move produces a correct reorder payload (no cross-column path triggered)
  - Write property-based test: for any array of N tasks (N ∈ [1..20]) with random `ordem` values, a same-column `CdkDragDrop` event produces an `itens` payload where every task whose `ordem !== newIndex` is included, and no entry has an unexpected `status` change
  - Verify test passes on unfixed code

  **Preservation 2 — Board-context dialog (Bug 2)**
  - Non-bug condition: `data.projetoId` is pre-set when dialog opens (not via `onProjetoChange`)
  - Observe: creator chip is pre-selected immediately when the dialog opens in board context
  - Assert that opening the dialog with `data.projetoId` pre-set renders the creator's chip in the Responsáveis field (identical to original behavior)
  - Verify test passes on unfixed code

  **Preservation 3 — Active task set (Bug 3)**
  - Non-bug condition: tasks with `Status NOT IN (Feito, Cancelado)` must be returned unchanged
  - Observe: for a dataset of mixed-status tasks, the active-task rows match a manually filtered result (`filter(t => t.status !== Feito && t.status !== Cancelado)`)
  - Write property-based test: for any list of tasks with randomly assigned statuses, `ObterParaDashboardAsync` (after fix) returns exactly the subset with active statuses — this test passes on unfixed code for the active-task rows it does return
  - Verify tests pass on unfixed code

  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [ ] 3. Fix Bug 1 — Kanban cross-column reorder (`kanban.ts`)

  - [ ] 3.1 Add `skipId` parameter to `coletarOrdens`
    - File: `src/TesisFlow.Web/ClientApp/src/app/features/tarefas/kanban.ts`
    - Add optional parameter `skipId?: number` to the `coletarOrdens` method signature
    - Inside the loop, add `if (t.id === skipId) continue;` before the `t.ordem !== i` guard
    - The same-column call path (`coletarOrdens(..., novoStatus, itens)` without `skipId`) must remain identical
    - _Bug_Condition: isBugCondition_1 — previousContainer !== container AND movedTask.ordem === event.currentIndex_
    - _Expected_Behavior: coletarOrdens skips only the explicitly excluded task; all other tasks with changed ordem are included_
    - _Preservation: same-column calls pass no skipId → behavior unchanged_
    - _Requirements: 2.1, 2.2, 3.1, 3.2_

  - [ ] 3.2 Push moved task explicitly in `soltar` cross-column branch
    - File: `src/TesisFlow.Web/ClientApp/src/app/features/tarefas/kanban.ts`
    - After `transferArrayItem`, retrieve `tarefa = event.container.data[event.currentIndex]`
    - Set `tarefa.status = novoStatus` and `tarefa.ordem = event.currentIndex`
    - Push `{ id: tarefa.id, status: novoStatus, ordem: event.currentIndex, usuarioId }` into `itens` before calling `coletarOrdens`
    - Call `coletarOrdens(event.container.data, novoStatus, itens, tarefa.id)` passing `skipId` to avoid duplicate
    - Call `coletarOrdens(event.previousContainer.data, statusOrigem, itens)` for the source column (no `skipId` needed)
    - _Bug_Condition: isBugCondition_1 — card at new index has ordem === currentIndex_
    - _Expected_Behavior: itens always contains the moved task with updated status and ordem_
    - _Preservation: same-column branch (`previousContainer === container`) is not modified_
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2_

  - [ ] 3.3 Verify bug condition exploration test for Bug 1 now passes
    - **Property 1: Expected Behavior** - Cross-Column Move Always Includes Moved Task
    - **IMPORTANT**: Re-run the SAME test written in task 1 — do NOT write a new test
    - Run the cross-column exploration test (empty column drop + matching-index drop)
    - **EXPECTED OUTCOME**: Test PASSES — moved task present in payload with correct `status` and `ordem`
    - _Requirements: 2.1, 2.2, 2.3_

  - [ ] 3.4 Verify preservation tests for Bug 1 still pass
    - **Property 2: Preservation** - Same-Column Reorder Unaffected
    - **IMPORTANT**: Re-run the SAME preservation tests from task 2 — do NOT write new tests
    - Run the same-column reorder property test
    - **EXPECTED OUTCOME**: Tests PASS — same-column payload is identical to original behavior

- [ ] 4. Fix Bug 2 — Default assignee in "Criar +" dialog (`global-task-dialog.ts`)

  - [ ] 4.1 Move `form.patchValue` inside the `projetoService.obter()` subscribe callback
    - File: `src/TesisFlow.Web/ClientApp/src/app/shared/global-task-dialog.ts`
    - Remove `form.patchValue({ responsavelIds: [this.data.criadorId] })` from the synchronous body of `onProjetoChange`
    - In the `projetoService.obter(projetoId).subscribe(projeto => { ... })` callback, place `form.patchValue({ responsavelIds: [this.data.criadorId] })` immediately after the line `this.membros = this.montarMembros(projeto)`
    - Do not modify the `quadroService.listarPorProjeto` subscribe block or any other part of `onProjetoChange`
    - _Bug_Condition: isBugCondition_2 — patchValue called while this.membros.length === 0_
    - _Expected_Behavior: patchValue runs only after this.membros is populated; <mat-select> has matching <mat-option> at patch time_
    - _Preservation: board-context dialog opening (data.projetoId pre-set) does not go through onProjetoChange → unchanged_
    - _Requirements: 2.4, 2.5, 3.3, 3.4_

  - [ ] 4.2 Verify bug condition exploration test for Bug 2 now passes
    - **Property 1: Expected Behavior** - Default Assignee Visible After Project Selection
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - Run the `onProjetoChange` spy test; assert `this.membros.length > 0` at patchValue time
    - **EXPECTED OUTCOME**: Test PASSES — `membros` is populated before `patchValue` fires
    - _Requirements: 2.4, 2.5_

  - [ ] 4.3 Verify preservation tests for Bug 2 still pass
    - **Property 2: Preservation** - Board-Context Dialog Behavior Unchanged
    - **IMPORTANT**: Re-run the SAME preservation tests from task 2 — do NOT write new tests
    - Run the board-context dialog preservation test
    - **EXPECTED OUTCOME**: Tests PASS — creator chip is pre-selected identically to original behavior

- [ ] 5. Fix Bug 3 — Dashboard performance (backend)

  - [ ] 5.1 Add `TarefaDashboardDTO` to `TarefaDTO.cs`
    - File: `src/TesisFlow.Modelo/DTOs/TarefaDTO.cs`
    - Add class `TarefaDashboardDTO` with properties: `Id (int)`, `Titulo (string)`, `Chave (string)`, `Status (StatusTarefa)`, `Prioridade (PrioridadeTarefa)`, `ProjetoId (int)`, `ProjetoNome (string)`, `DataEntrega (DateTime?)`, `Responsaveis (List<ResponsavelDTO>)`
    - Do not modify any existing DTO class
    - _Requirements: 2.6, 2.7_

  - [ ] 5.2 Add `ObterParaDashboardAsync` signature to `ITarefaRepositorio`
    - File: `src/TesisFlow.Core/Interfaces/ITarefaRepositorio.cs`
    - Add method signature: `Task<IEnumerable<TarefaDashboardDTO>> ObterParaDashboardAsync(int usuarioId);`
    - Do not remove or alter existing interface members
    - _Requirements: 2.6, 2.7, 3.6_

  - [ ] 5.3 Implement `ObterParaDashboardAsync` in `TarefaRepositorio.cs`
    - File: `src/TesisFlow.Core/Servicos/Tarefas/TarefaRepositorio.cs`
    - Implement the interface method using `AsNoTracking()`
    - Filter: `Ativo == true AND Status NOT IN (Feito, Cancelado) AND TarefaResponsaveis.Any(tr => tr.UsuarioId == usuarioId)`
    - Project via `Select` to `TarefaDashboardDTO` — no `Include` for `Categoria`, `Criador`, or `Sprint`
    - Include `Responsaveis` via a subquery/projection inside `Select` (not via `Include`)
    - `ObterPorResponsavelAsync` must remain unmodified
    - _Bug_Condition: isBugCondition_3 — query returns Feito/Cancelado tasks and loads unused navigation properties_
    - _Expected_Behavior: result contains only active-status tasks; DTO has no Categoria/Criador/Sprint fields_
    - _Preservation: ObterPorResponsavelAsync is not touched; callers of that method are unaffected_
    - _Requirements: 2.6, 2.7, 3.5, 3.6_

  - [ ] 5.4 Add `ObterParaDashboardAsync` to `TarefaConsultar.cs`
    - File: `src/TesisFlow.Core/Servicos/Tarefas/TarefaConsultar.cs`
    - Add method `public async Task<IEnumerable<TarefaDashboardDTO>> ObterParaDashboardAsync(int usuarioId)` that delegates to `_repositorio.ObterParaDashboardAsync(usuarioId)`
    - _Requirements: 2.6, 2.7_

  - [ ] 5.5 Add `GET /api/Tarefas/dashboard` endpoint to `TarefasController.cs`
    - File: `src/TesisFlow.Api/Controllers/TarefasController.cs`
    - Add `[HttpGet("dashboard")]` action that calls `await _consultar.ObterParaDashboardAsync(UsuarioAtual())` and returns `Ok(tarefas)`
    - Annotate with `[Authorize]` consistent with existing controller actions
    - Do not modify existing actions
    - _Requirements: 2.6, 2.7_

  - [ ] 5.6 Verify bug condition exploration test for Bug 3 (backend) now passes
    - **Property 1: Expected Behavior** - Dashboard Endpoint Returns Only Active Tasks
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - Seed the in-memory context with Feito/Cancelado tasks; assert none are returned by `ObterParaDashboardAsync`
    - **EXPECTED OUTCOME**: Test PASSES
    - _Requirements: 2.6, 2.7_

  - [ ] 5.7 Verify preservation tests for Bug 3 (backend) still pass
    - **Property 2: Preservation** - Active Task Set Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Assert active-status tasks returned by `ObterParaDashboardAsync` match the expected filtered set
    - **EXPECTED OUTCOME**: Tests PASS

- [ ] 6. Fix Bug 3 — Dashboard performance (frontend)

  - [ ] 6.1 Add `listarDashboard()` method to `tarefa.service.ts`
    - File: `src/TesisFlow.Web/ClientApp/src/app/features/tarefas/tarefa.service.ts`
    - Add method `listarDashboard(): Observable<Tarefa[]>` that calls `this.api.get<Tarefa[]>('Tarefas/dashboard')`
    - Do not modify existing service methods
    - _Requirements: 2.6, 2.7, 2.8_

  - [ ] 6.2 Refactor `ngOnInit` in `dashboard.ts` to use `forkJoin` and guard `meuDia`
    - File: `src/TesisFlow.Web/ClientApp/src/app/features/dashboard/dashboard.ts`
    - Replace sequential `carregar()` / `carregarComentariosRecentes()` calls with a single `forkJoin({ tarefas: tarefaService.listarDashboard(), comentarios: comentarioService.listarRecentes() })`
    - In the `next` callback: assign `this.todasTarefas = tarefas`, `this.comentariosRecentes = comentarios`, call `this.agrupar()`, set `this.carregando = false`, call `cdr.markForCheck()`
    - In the `error` callback: set `this.carregando = false`
    - Wrap `meuDiaService.inicializar()` with a guard: `if (!meuDiaService.inicializado()) { meuDiaService.inicializar(); }`
    - Add boolean flag or use existing mechanism for `meuDiaService.inicializado()` — if no such method exists, add `private inicializado = false` to `MeuDiaService` and set it to `true` after first initialization
    - `agrupar()` may keep its existing `Feito`/`Cancelado` filter — it is now a no-op but harmless
    - _Bug_Condition: isBugCondition_3 — calls are sequential, meuDia re-initializes on every visit_
    - _Expected_Behavior: parallel forkJoin dispatch; meuDia initialized once per session_
    - _Preservation: dashboard data displayed is identical; navigation away and back does not error_
    - _Requirements: 2.8, 2.9, 3.5, 3.7, 3.8_

  - [ ] 6.3 Verify bug condition exploration test for Bug 3 (frontend) now passes
    - **Property 1: Expected Behavior** - Dashboard Loads Tasks and Comments in Parallel
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - Assert `listarRecentes()` observable is subscribed before `listarDashboard()` completes (via `forkJoin`)
    - **EXPECTED OUTCOME**: Test PASSES — both calls dispatched concurrently
    - _Requirements: 2.8, 2.9_

  - [ ] 6.4 Verify preservation tests for Bug 3 (frontend) still pass
    - **Property 2: Preservation** - Dashboard Data Correct After Parallelisation
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Assert displayed tasks match expected active-status set; assert meuDia does not re-initialize on second visit
    - **EXPECTED OUTCOME**: Tests PASS
    - _Requirements: 3.5, 3.7, 3.8_

- [ ] 7. Checkpoint — Ensure all tests pass
  - Run the full test suite (unit + property-based + integration) for all three bugs
  - Confirm Property 1 (bug condition) tests pass for Bugs 1, 2, and 3
  - Confirm Property 2 (preservation) tests pass for Bugs 1, 2, and 3
  - Confirm `PUT /api/Tarefas/reordenar` returns HTTP 200 for cross-column drag to empty column
  - Confirm the Responsáveis chip is visible after selecting a project in the "Criar +" dialog
  - Confirm `GET /api/Tarefas/dashboard` returns only active-status tasks
  - Confirm dashboard network waterfall shows parallel `listarDashboard` and `listarRecentes` requests
  - Confirm `meuDiaService.inicializar()` is not called twice across two dashboard visits
  - Ask the user if any questions arise before closing the bugfix
