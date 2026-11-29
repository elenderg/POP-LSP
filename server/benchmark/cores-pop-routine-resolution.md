# Profile: routine resolution in `cores.pop`

## Scope and method

- Source: `/home/admin/teste/cores.pop` (Windows-1252), analyzed with declarations,
  globals, and routines from the 22 `.pop` files in `/home/admin/teste/`.
- The existing resolver profiler normally retains only 10 calls and 5 candidates.
  For this measurement, those retention limits were increased in memory only, so
  the workspace and source files were not modified to collect the complete list.
- Times below are wall-clock times from the instrumented resolver. Profiling adds
  overhead; use them to rank work and compare candidates within a call, not as
  uninstrumented editor latency.

## Summary

| Metric | Value |
| --- | ---: |
| Routine calls profiled | 3,031 |
| Calls resolved / unresolved | 3,031 / 0 |
| Routine-name candidates across calls | 126,475 |
| Maximum name candidates for one call | 150 |
| Candidates examined by the slowest call | 111 |

The 20 slowest calls in the retained profile were all `Pinte ... na diagonal`
statements. Each examined 111 `pinte` candidates. In the slowest call, 60
candidates were rejected by argument count, 49 by type compatibility, and 2
remained compatible. The call performed 51 expression-type resolutions.

## Slowest statement occurrences

The candidate table below is for the slowest occurrence (line 3828). Other
occurrences in this table also examined 111 candidates; the list of signatures
was the same. Their per-call totals are shown here because candidate-level
profiling was retained for the slowest occurrence.

| Rank | Line | Statement | Total | Candidates |
| ---: | ---: | --- | ---: | ---: |
| 1 | 3828 | `Pinte 1 quadrado na diagonal` | 32.399 ms | 111 |
| 2 | 3826 | `Pinte 1 quadrado na diagonal` | 32.141 ms | 111 |
| 3 | 3673 | `Pinte 1 quadrado na diagonal` | 31.879 ms | 111 |
| 4 | 3786 | `Pinte 1 quadrado na diagonal` | 31.421 ms | 111 |
| 5 | 3822 | `Pinte 1 quadrado na diagonal` | 31.322 ms | 111 |
| 6 | 3820 | `Pinte 1 quadrado na diagonal` | 31.314 ms | 111 |
| 7 | 3790 | `Pinte 2 quadrados na diagonal` | 31.199 ms | 111 |
| 8 | 3702 | `Pinte 1 quadrado na diagonal` | 31.140 ms | 111 |
| 9 | 3763 | `Pinte 1 quadrado na diagonal` | 31.073 ms | 111 |
| 10 | 3765 | `Pinte 1 quadrado na diagonal` | 31.018 ms | 111 |
| 11 | 3759 | `Pinte 75/100 quadrado na diagonal` | 31.002 ms | 111 |
| 12 | 3761 | `Pinte 75/100 quadrado na diagonal` | 30.927 ms | 111 |
| 13 | 3677 | `Pinte 1 quadrado na diagonal` | 30.881 ms | 111 |
| 14 | 3731 | `Pinte 1 quadrado na diagonal` | 30.855 ms | 111 |
| 15 | 3735 | `Pinte 1 quadrado na diagonal` | 30.831 ms | 111 |
| 16 | 3685 | `Pinte 1 quadrado na diagonal` | 30.810 ms | 111 |
| 17 | 3788 | `Pinte 1 quadrado na diagonal` | 30.798 ms | 111 |
| 18 | 3757 | `Pinte 1 quadrado na diagonal` | 30.713 ms | 111 |
| 19 | 3725 | `Pinte 1 quadrado na diagonal` | 30.655 ms | 111 |
| 20 | 3755 | `Pinte 1 quadrado na diagonal` | 30.635 ms | 111 |

## Candidate timing for line 3828

Each row is one candidate visited by the resolver, in candidate visitation order.
The signature lists parameter types; duplicate signatures are separate candidate
entries in the parser's catalog. `Arity` means rejected by argument count,
`type` means rejected by type compatibility, and `valid` means the candidate
passed those checks.

| # | Candidate (`pinte` + parameter types) | Arguments | Time | Result |
| ---: | --- | ---: | ---: | --- |
| 1 | `byte` | 1 | 0.029 ms | type |
| 2 | `linha reta` · `caixa` | 2 | 0.019 ms | type |
| 3 | `linha reta` · `caixa` | 2 | 0.008 ms | type |
| 4 | `quadrados` | 1 | 1.590 ms | valid |
| 5 | `quadrados` | 1 | 1.567 ms | valid |
| 6 | `twips` | 1 | 1.675 ms | type |
| 7 | `caixa` · `cor` | 2 | 0.016 ms | type |
| 8 | `string` | 1 | 0.007 ms | type |
| 9 | `string` · `localização` · `raio` | 2 | 0.009 ms | arity |
| 10 | `string` · `caixa` | 2 | 0.010 ms | type |
| 11 | `string` · `fração` | 2 | 0.008 ms | type |
| 12 | `string` · `cor` | 2 | 0.008 ms | type |
| 13 | `string` · `cor` · `caixa` | 2 | 0.008 ms | arity |
| 14 | `string` · `cor` · `caixa` | 2 | 0.007 ms | arity |
| 15 | `string` · `cor` · `caixa` | 2 | 0.006 ms | arity |
| 16 | `string` · `cor` · `raio` · `localização` | 2 | 0.006 ms | arity |
| 17 | `string` · `cor` · `raio` · `localização` | 2 | 0.005 ms | arity |
| 18 | `string` · `cor` · `twips` · `caixa` | 2 | 0.008 ms | arity |
| 19 | `string` · `cor` · `twips` · `caixa` | 2 | 0.005 ms | arity |
| 20 | `string` · `localização` · `cor` · `fonte` | 2 | 0.007 ms | arity |
| 21 | `caixa arredondada` · `cor da borda` · `cor de preenchimento` | 2 | 0.006 ms | arity |
| 22 | `polígono` · `cor` · `cor` | 2 | 0.007 ms | arity |
| 23 | `imagem` | 1 | 0.006 ms | type |
| 24 | `linha reta` · `cor` | 2 | 0.008 ms | type |
| 25 | `console` | 1 | 0.005 ms | type |
| 26 | `caixa` · `cor` | 2 | 0.008 ms | type |
| 27 | `círculo` · `twips` | 2 | 1.683 ms | type |
| 28 | `círculo` · `largura` | 2 | 1.703 ms | type |
| 29 | `elipse` | 1 | 0.010 ms | type |
| 30 | `ponto circular` · `twips` · `cor` | 2 | 0.021 ms | arity |
| 31 | `ponto circular` · `twips` · `localização` · `cor` | 2 | 0.009 ms | arity |
| 32 | `linha reta` | 1 | 0.007 ms | type |
| 33 | `elipse` · `localização` · `cor` | 2 | 0.008 ms | arity |
| 34 | `elipse` · `cor` | 2 | 0.009 ms | type |
| 35 | `flecha estilizada` · `twips` · `cor` | 2 | 0.009 ms | arity |
| 36 | `figura geométrica` · `cor` | 2 | 0.009 ms | type |
| 37 | `figura geométrica` · `lados` · `twips` | 2 | 0.011 ms | arity |
| 38 | `figura geométrica` · `lados` · `twips` | 2 | 0.007 ms | arity |
| 39 | `figura geométrica` · `lados` · `twips` | 2 | 0.007 ms | arity |
| 40 | `figura geométrica` · `lados` · `twips` · `cor` | 2 | 0.006 ms | arity |
| 41 | `figura geométrica` · `lados` · `twips` · `cor` | 2 | 0.006 ms | arity |
| 42 | `semicírculo` · `tamanho` | 2 | 1.657 ms | type |
| 43 | `semicírculo` · `twips` | 2 | 1.675 ms | type |
| 44 | `hexágono` · `quantidade de caracteres` | 2 | 1.658 ms | type |
| 45 | `polígono` | 1 | 0.008 ms | type |
| 46 | `linha reta` · `twips` | 2 | 1.648 ms | type |
| 47 | `linha reta` · `caixa` · `cor` | 2 | 0.009 ms | arity |
| 48 | `linha reta` · `caixa` · `cor` | 2 | 0.005 ms | arity |
| 49 | `linha reta` · `caixa` · `cor` | 2 | 0.006 ms | arity |
| 50 | `linha reta` · `caixa` · `cor` | 2 | 0.005 ms | arity |
| 51 | `linha reta` · `twips` · `twips` | 2 | 0.015 ms | arity |
| 52 | `linha reta` · `twips` · `twips` | 2 | 0.006 ms | arity |
| 53 | `linha reta` · `twips` · `twips` | 2 | 0.607 ms | arity |
| 54 | `linha reta` · `twips` | 2 | 2.315 ms | type |
| 55 | `linha reta` · `twips` | 2 | 1.685 ms | type |
| 56 | `linha reta` · `twips` | 2 | 1.638 ms | type |
| 57 | `linha reta` · `cor` · `twips` | 2 | 0.010 ms | arity |
| 58 | `linha reta` · `cor` · `twips` | 2 | 0.017 ms | arity |
| 59 | `linha reta` · `cor` · `twips` · `twips` | 2 | 0.009 ms | arity |
| 60 | `número` · `caixa` · `cor` | 2 | 0.008 ms | arity |
| 61 | `imagem` · `gpGraphic` · `coordenada X` · `coordenada Y` | 2 | 0.007 ms | arity |
| 62 | `caixa arredondada` | 1 | 0.008 ms | type |
| 63 | `polígono` · `cor` | 2 | 0.010 ms | type |
| 64 | `quadrante circular` · `tamanho` | 2 | 1.633 ms | type |
| 65 | `quadrante circular` · `twips` | 2 | 1.706 ms | type |
| 66 | `quadrante circular` · `twips` · `twips` | 2 | 0.029 ms | arity |
| 67 | `retângulo` · `twips` · `twips` | 2 | 0.021 ms | arity |
| 68 | `caixa` | 1 | 0.012 ms | type |
| 69 | `caixa arredondada` · `cor` | 2 | 0.012 ms | type |
| 70 | `linha de texto` · `caixa de texto` | 2 | 0.034 ms | type |
| 71 | `espiral` · `twips` | 2 | 1.651 ms | type |
| 72 | `espiral` · `twips` | 2 | 1.736 ms | type |
| 73 | `espiral` · `tamanho` | 2 | 1.653 ms | type |
| 74 | `espiral` · `twips` | 2 | 1.669 ms | type |
| 75 | `localização` | 1 | 0.010 ms | type |
| 76 | `localização` · `cor` | 2 | 0.012 ms | type |
| 77 | `estrela` · `contagem` · `tamanho` | 2 | 0.009 ms | arity |
| 78 | `string` · `caixa` | 2 | 0.010 ms | type |
| 79 | `string` · `caixa` | 2 | 0.007 ms | type |
| 80 | `string` · `caixa` · `cor` | 2 | 0.006 ms | arity |
| 81 | `string` · `caixa` · `cor` | 2 | 0.004 ms | arity |
| 82 | `string` · `caixa` · `cor` · `fonte` | 2 | 0.010 ms | arity |
| 83 | `string` · `caixa` · `cor` · `fonte` | 2 | 0.006 ms | arity |
| 84 | `string` · `caixa` · `fonte` | 2 | 0.006 ms | arity |
| 85 | `string` · `caixa` · `fonte` | 2 | 0.005 ms | arity |
| 86 | `string` · `caixa` | 2 | 0.008 ms | type |
| 87 | `string` · `caixa` | 2 | 0.026 ms | type |
| 88 | `string` · `caixa` · `cor` | 2 | 0.012 ms | arity |
| 89 | `string` · `caixa` · `cor` | 2 | 0.037 ms | arity |
| 90 | `string` · `caixa` · `cor` · `fonte` | 2 | 0.007 ms | arity |
| 91 | `string` · `caixa` · `cor` · `fonte` | 2 | 0.005 ms | arity |
| 92 | `string` · `caixa` · `fonte` | 2 | 0.005 ms | arity |
| 93 | `string` · `caixa` · `fonte` | 2 | 0.006 ms | arity |
| 94 | `string` · `localização` · `cor` | 2 | 0.005 ms | arity |
| 95 | `string` · `caixa` | 2 | 0.011 ms | type |
| 96 | `string` · `caixa` · `número` · `cor` · `fonte` · `alinhamento` | 2 | 0.007 ms | arity |
| 97 | `string` · `caixa` · `alinhamento` | 2 | 0.005 ms | arity |
| 98 | `string` · `caixa` · `cor` | 2 | 0.005 ms | arity |
| 99 | `string` · `caixa` · `cor` · `alinhamento` | 2 | 0.006 ms | arity |
| 100 | `string` · `caixa` · `cor` · `fonte` · `alinhamento` | 2 | 0.007 ms | arity |
| 101 | `string` · `caixa` · `fonte` · `alinhamento` | 2 | 0.005 ms | arity |
| 102 | `string` · `caixa` | 2 | 0.010 ms | type |
| 103 | `string` · `caixa` · `cor` | 2 | 0.012 ms | arity |
| 104 | `string` · `caixa` · `cor` · `fonte` | 2 | 0.007 ms | arity |
| 105 | `string` · `caixa` · `fonte` | 2 | 0.005 ms | arity |
| 106 | `terminal` | 1 | 0.006 ms | type |
| 107 | `caixa de texto` | 1 | 0.006 ms | type |
| 108 | `alternativas` · `caixa` | 2 | 0.011 ms | type |
| 109 | `alternativas` · `caixa` · `cor` | 2 | 0.007 ms | arity |
| 110 | `elipse` · `cor` · `cor` | 2 | 0.008 ms | arity |
| 111 | `caixa` · `cor` · `cor` | 2 | 0.006 ms | arity |
