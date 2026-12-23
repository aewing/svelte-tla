import cvc5
# The two halves of an inductive proof: the start satisfies the claim, and every step keeps it.
PROBLEMS={
 'start, any maximum':'(declare-const m Int)(assert (not (and (<= 1 1) (<= 1 m))))',
 'start, maximum at least 1':'(declare-const m Int)(assert (<= 1 m))(assert (not (and (<= 1 1) (<= 1 m))))',
 'more':'(declare-const q Int)(declare-const m Int)(declare-const q2 Int)(assert (and (<= 1 q) (<= q m)))(assert (= q2 (ite (< q m) (+ q 1) q)))(assert (not (and (<= 1 q2) (<= q2 m))))',
 'less':'(declare-const q Int)(declare-const m Int)(declare-const q2 Int)(assert (and (<= 1 q) (<= q m)))(assert (= q2 (ite (> q 1) (- q 1) q)))(assert (not (and (<= 1 q2) (<= q2 m))))',
}
for name,body in PROBLEMS.items():
    tm=cvc5.TermManager(); s=cvc5.Solver(tm); s.setOption('produce-proofs','true'); s.setOption('produce-models','true'); s.setOption('proof-granularity','dsl-rewrite'); s.setLogic('QF_LIA')
    p=cvc5.InputParser(s); p.setStringInput(cvc5.InputLanguage.SMT_LIB_2_6,body,'x'); sm=p.getSymbolManager()
    while not (c:=p.nextCommand()).isNull(): c.invoke(s,sm)
    r=str(s.checkSat()); f=name.replace(' ','_').replace(',','')
    if r=='unsat':
        t=s.proofToString(s.getProof()[0],cvc5.ProofFormat.CPC); t=(t.decode() if isinstance(t,bytes) else t).strip()
        t=t[1:].rstrip()[:-1]
        open(f+'.cpc','w').write('\n'.join(l for l in t.split('\n') if not l.startswith('(declare-const')))
        open(f+'.smt2','w').write('(set-logic QF_LIA)\n'+body.replace(')(assert',')\n(assert')+'\n(check-sat)\n')
    print(f, r, '' if r=='unsat' else ', '.join(f'{v}={s.getValue(v)}' for v in sm.getDeclaredTerms()))
