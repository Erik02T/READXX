#!/usr/bin/env python3
"""Validate declared architecture readiness; read-only, standard library only."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

CATALOG = json.loads((Path(__file__).resolve().parents[6] / 'assets/gate-criteria.json').read_text(encoding='utf-8'))
PLACEHOLDERS = {'tbd', 'todo', 'preencher', 'a definir', 'não definido', 'nao definido', 'unknown', 'pendente', 'n/a', '-'}


def text_ok(value):
    return isinstance(value, str) and bool(value.strip()) and value.strip().casefold() not in PLACEHOLDERS and not re.fullmatch(r'\[.*\]', value.strip())


def boolean(value):
    return type(value) is bool


def evaluate(data, docs_root=None):
    """Return deterministic result; do not fetch URLs, run commands or write files."""
    errors, blockers, conditions = [], [], []
    root = Path(docs_root).resolve() if docs_root is not None else None

    def error(msg):
        errors.append(msg)

    def evidence(item, label, required):
        values = item.get('evidence')
        if not isinstance(values, list) or any(not text_ok(v) for v in values):
            error(label + ': evidence deve ser lista de localizadores válidos')
            return
        if required and not values:
            error(label + ': evidence obrigatória')
        for ref in values:
            try:
                url = urlsplit(ref)
            except ValueError:
                error(label + ': URL malformada')
                continue
            if url.scheme in ('http', 'https'):
                if not url.netloc:
                    error(label + ': URL sem host')
            elif ref.startswith('evidence:'):
                if not text_ok(ref[len('evidence:'):]):
                    error(label + ': evidence ID ausente')
            elif url.scheme:
                error(label + ': esquema de evidência não suportado')
            elif root is not None:
                relative = ref.split('#', 1)[0]
                path = (root / relative).resolve()
                if not relative or Path(relative).is_absolute() or not path.is_relative_to(root):
                    error(label + ': caminho local deve permanecer relativo à raiz')
                elif not path.is_file():
                    error(label + ': arquivo de evidência inexistente: ' + relative)

    def condition(item, label):
        fields = ('action', 'owner', 'closure_criteria')
        if any(not text_ok(item.get(f)) for f in fields):
            error(label + ': condição exige action, owner e closure_criteria concretos')
        else:
            conditions.append({'id': label, **{f: item[f] for f in fields}})

    if not isinstance(data, dict):
        return {'result': 'INVALID', 'errors': ['Entrada deve ser objeto JSON']}
    if type(data.get('schema_version')) is not int or data.get('schema_version') != 1:
        error('schema_version deve ser 1')
    for field in ('project', 'scope', 'baseline'):
        if not text_ok(data.get(field)):
            error(field + ': identificação concreta obrigatória')
    criteria = data.get('criteria')
    if not isinstance(criteria, list):
        error('criteria deve ser lista com G01–G30')
        criteria = []
    seen = set()
    statuses = {}
    for item in criteria:
        if not isinstance(item, dict):
            error('Critério deve ser objeto')
            continue
        cid = item.get('id')
        if not isinstance(cid, str) or cid not in CATALOG or cid in seen:
            error('ID de critério desconhecido ou duplicado: ' + str(cid))
            continue
        seen.add(cid)
        status = item.get('status')
        statuses[cid] = status
        if status not in ('passed', 'pending', 'failed', 'not_applicable'):
            error(cid + ': status desconhecido')
        if not all(boolean(item.get(f)) for f in ('required', 'blocking')):
            error(cid + ': required e blocking devem ser booleanos')
        if not text_ok(item.get('reason')):
            error(cid + ': justificativa concreta obrigatória')
        evidence(item, cid, status in ('passed', 'failed'))
        if status == 'failed':
            if item.get('required') is not False or item.get('blocking') is not False:
                blockers.append(cid + ': critério não atendido')
            else:
                condition(item, cid)
        elif status == 'pending':
            if not text_ok(item.get('pending')):
                error(cid + ': pendência concreta obrigatória')
            if item.get('blocking') is not False:
                blockers.append(cid + ': pendência bloqueante')
            else:
                condition(item, cid)

    if seen != set(CATALOG):
        error('Critérios ausentes: ' + ', '.join(sorted(set(CATALOG) - seen)))

    risks = data.get('risks')
    if not isinstance(risks, list):
        error('risks deve ser lista, mesmo vazia')
        risks = []
    risk_ids = set()
    for item in risks:
        if not isinstance(item, dict):
            error('Risco deve ser objeto')
            continue
        rid = item.get('id')
        if not text_ok(rid) or rid in risk_ids:
            error('Risco com ID inválido/duplicado')
            continue
        risk_ids.add(rid)
        if item.get('severity') not in ('critical', 'high', 'medium', 'low') or item.get('status') not in ('open', 'mitigated', 'closed'):
            error(rid + ': severity/status inválido')
        if not boolean(item.get('blocking')) or not text_ok(item.get('reason')):
            error(rid + ': blocking boolean e reason obrigatórios')
        evidence(item, rid, True)
        if item.get('status') == 'open':
            if item.get('severity') == 'critical' or item.get('blocking') is not False:
                blockers.append(rid + ': risco aberto bloqueante')
            else:
                condition(item, rid)

    upstream = data.get('upstream_gates')
    if not isinstance(upstream, list):
        error('upstream_gates deve ser lista, mesmo vazia')
        upstream = []
    phases = set()
    for item in upstream:
        if not isinstance(item, dict):
            error('Gate anterior deve ser objeto')
            continue
        phase = item.get('phase')
        if not text_ok(phase) or phase in phases:
            error('Fase anterior inválida/duplicada')
            continue
        phases.add(phase)
        if item.get('result') not in ('GO', 'CONDITIONAL GO', 'NO-GO') or not boolean(item.get('unresolved_blockers')) or not text_ok(item.get('reason')):
            error(phase + ': gate anterior inválido')
        evidence(item, phase, True)
        if item.get('unresolved_blockers') is True or item.get('result') == 'NO-GO':
            blockers.append(phase + ': bloqueio anterior')
        elif item.get('result') == 'CONDITIONAL GO':
            pending = item.get('conditions')
            if not isinstance(pending, list) or not pending:
                error(phase + ': condições anteriores não transportadas')
            else:
                for n, c in enumerate(pending, 1):
                    if not isinstance(c, dict):
                        error(phase + ': condição inválida')
                    else:
                        condition(c, phase + '-condition-' + str(n))

    result = 'INVALID' if errors else 'NO-GO' if blockers else 'CONDITIONAL GO' if conditions else 'GO'
    result = {
        'schema_version': 1, 'project': data.get('project'), 'scope': data.get('scope'), 'baseline': data.get('baseline'),
        'result': result, 'criteria_count': len(seen), 'statuses': statuses, 'blockers': blockers, 'conditions': conditions,
        'risks': [r for r in risks if isinstance(r, dict)], 'upstream_gates': upstream,
        'errors': errors,
        'limitation': 'Conferência de declarações e arquivos locais; não valida conteúdo, âncoras, viabilidade, aprovação ou implementação.'
    }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--docs-root', type=Path)
    args = parser.parse_args()
    try:
        if args.docs_root is not None and not args.docs_root.is_dir():
            raise ValueError('docs-root deve existir e ser diretório')
        def unique(pairs):
            d = {}
            for k, v in pairs:
                if k in d:
                    raise ValueError('Chave JSON duplicada: ' + k)
                d[k] = v
            return d
        data = json.loads(args.input.read_text(encoding='utf-8'), object_pairs_hook=unique)
        result = evaluate(data, args.docs_root)
    except (OSError, ValueError, TypeError) as exc:
        result = {'result': 'INVALID', 'errors': [str(exc)]}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return {'GO': 0, 'CONDITIONAL GO': 1, 'NO-GO': 2, 'INVALID': 3}[result['result']]


if __name__ == '__main__':
    raise SystemExit(main())