import cvc5, time, sys
from collections import Counter
# One inductive step per case: from ANY state satisfying the invariant, one handler keeps it. Writes a certificate for each
# case that is proved, for Ethos to check.
FP='''
(define-fun n ((x Float64)) Bool (and (not (fp.isNaN x)) (not (fp.isInfinite x))))
(define-fun one () Float64 ((_ to_fp 11 53) RNE 1.0))
(define-fun lim () Float64 ((_ to_fp 11 53) RNE %s))
(declare-const q Float64) (declare-const q2 Float64)
(assert (n q)) (assert (fp.leq one q)) (assert (fp.leq q lim))
(assert (= q2 (ite (fp.lt q lim) (fp.add RNE q one) q)))
(assert (not (and (fp.leq one q2) (fp.leq q2 lim))))
'''
CASES={
 # cart: qty stays in 1..max for every max, over exact integers
 'integers: 1<=qty<=max is inductive':('quantity','QF_LIA','(declare-const q Int)(declare-const m Int)(declare-const q2 Int)(assert (and (<= 1 q) (<= q m)))(assert (= q2 (ite (< q m) (+ q 1) q)))(assert (not (and (<= 1 q2) (<= q2 m))))','unsat'),
 # two guards and status strings: never two payments in flight
 'strings+ints: one payment in flight':('payments','QF_SLIA','(declare-const s String)(declare-const p Int)(declare-const s2 String)(declare-const p2 Int)(assert (= (= s "sending") (= p 1)))(assert (or (= p 0) (= p 1)))(assert (= s2 "sending"))(assert (ite (= s "sending") (= p2 p) (= p2 (+ p 1))))(assert (not (and (= (= s2 "sending") (= p2 1)) (or (= p2 0) (= p2 1)))))','unsat'),
 'strings, guard removed: must fail':('unguarded','QF_SLIA','(declare-const s String)(declare-const p Int)(declare-const p2 Int)(assert (= (= s "sending") (= p 1)))(assert (or (= p 0) (= p 1)))(assert (= p2 (+ p 1)))(assert (not (or (= p2 0) (= p2 1))))','sat'),
 'doubles: qty+1 stays in 1..3 (whole or not)':('any_number','QF_FP',FP%'3.0','sat'),
 'doubles, whole numbers only':('floating_point','QF_FP',FP%'3.0'+'(assert (= q (fp.roundToIntegral RNE q)))','unsat'),
}
for name,(file,logic,body,want) in CASES.items():
    tm=cvc5.TermManager(); s=cvc5.Solver(tm); s.setOption('produce-proofs','true'); s.setOption('produce-models','true'); s.setOption('proof-granularity','dsl-rewrite'); s.setOption('tlimit-per','40000'); s.setLogic(logic)
    p=cvc5.InputParser(s); p.setStringInput(cvc5.InputLanguage.SMT_LIB_2_6,body,'x'); sm=p.getSymbolManager()
    while True:
        c=p.nextCommand()
        if c.isNull(): break
        c.invoke(s,sm)
    t=time.time(); r=str(s.checkSat()); dt=time.time()-t; extra=''
    if r=='unsat':
        t=time.time(); pf=s.getProof()[0]; txt=s.proofToString(pf,cvc5.ProofFormat.CPC); txt=txt.decode() if isinstance(txt,bytes) else txt
        # The certificate stands between two lines that hold only a parenthesis. The problem declares the constants. Ethos cannot
        # read the short names for floating point, so that certificate is checked without its problem.
        open(file+'.cpc','w').write('\n'.join(l for l in txt.split('\n') if l not in ('(',')') and (logic=='QF_FP' or not l.startswith('(declare-const'))))
        open(file+'.smt2','w').write('(set-logic '+logic+')\n'+body+'\n(check-sat)\n')
        trust=txt.count(':rule trust'); extra=f'proof {len(txt)//1024} KB, {txt.count("(step")} steps, {trust} unchecked (trust) steps, printed in {time.time()-t:.1f}s'
    elif r=='sat':
        extra='counterexample '+', '.join(f'{v}={s.getValue(v)}' for v in sm.getDeclaredTerms())
    print(('OK  ' if r==want else 'DIFF'),name,'->',r,f'{dt:.2f}s',extra[:230],flush=True)
