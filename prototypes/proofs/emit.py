import re,sys
src=open('prove.py').read().replace("trust=txt.count","open('pf_'+str(len(name))+'.eo','w').write(txt); print('  file pf_%d.eo'%len(name), sorted(set(re.findall(r':rule (trust\\w*)[^)]*',txt)))); trust=txt.count")
exec("import re\n"+src)
