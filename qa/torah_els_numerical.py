"""Independent SciPy arithmetic check, not validation of the text/null model."""
import json, math, subprocess
from scipy import __version__
from scipy.stats import poisson
import mpmath as mp
mp.mp.dps=45
cases=[]
for lam in (1e-12,1e-6,.01,.1,.5,1,2,5,10,20,50,100,255,256,500,745,1000,10000,100000,1000000,2000000):
    for z in (-40,-20,-10,-5,-2,-1,0,1,2,3,5,8,10,15,20,30,40):
        cases.append((max(0,round(lam+z*math.sqrt(lam))),lam))
    for k in (0,1,2,10,20,50,100,255,256,500):
        cases.append((k,lam))
cases=sorted(set(cases))
js="""import {poissonUpper} from './public/torah-els.js';let s='';for await(const chunk of process.stdin)s+=chunk;console.log(JSON.stringify(JSON.parse(s).map(([k,l])=>poissonUpper(k,l))));"""
r=subprocess.run(['node','--input-type=module','-e',js],input=json.dumps(cases),text=True,capture_output=True,check=True)
values=json.loads(r.stdout)
checked=0;max_relative=0;underflow=0;mp_checked=0
for (k,lam),actual in zip(cases,values):
    expected=float(poisson.sf(k-1,lam))
    assert math.isfinite(actual) and 0<=actual<=1,(k,lam,actual)
    if expected>1e-290:
        relative=abs(actual/expected-1)
        if relative>=1e-7:
            # Some SciPy large-rate tails lose precision. Check disputed
            # values independently using high-precision loggamma and
            # a unit-scaled probability sum, not the JS Stirling formula.
            l=mp.mpf(lam);term=mp.mpf(1);summed=term
            if k>l:
                n=k
                while True:
                    n+=1;term*=l/n;summed+=term
                    if term<summed*mp.mpf('1e-40'):break
                expected=float(mp.exp(k*mp.log(l)-l-mp.loggamma(k+1))*summed)
            else:
                for n in range(k-1,0,-1):
                    term*=n/l;summed+=term
                    if term<summed*mp.mpf('1e-40'):break
                expected=float(1-mp.exp((k-1)*mp.log(l)-l-mp.loggamma(k))*summed)
            relative=abs(actual/expected-1);mp_checked+=1
        max_relative=max(max_relative,relative);checked+=1
        assert relative<1e-7,(k,lam,actual,expected,relative)
    else:
        assert actual<1e-280,(k,lam,actual,expected)
        underflow+=1
print(f'SciPy {__version__}: {len(cases)} cases, {checked} relative checks, {underflow} extreme tails bounded; {mp_checked} disputed SciPy cases checked with 45-digit mpmath; max relative error {max_relative:.3g}.')
