// What names of hosts turn each character into, from Unicode 17.0. Made by idna.mjs. Numbers are in base 36.
// `a-b!` cannot be used, `a-b>n` and `a-b<n` move by n, `a-b~` moves every second one by one, and `a=x+y` becomes those.
const idna_table = `
	3k-4g! 4o! 4q<21 4t= 4v! 4y-4z<3k 50! 51>lj 54! 55<3s 56<23 58=1d+6dg+1g 59=1d+6dg+1e 5a=1f+6dg+1g 5c-5y>w 60-66>w 74-8e~ 8g=2x+lj 8i=2x+2y 8j=2x+2y
	8k>1 8m>1 8p-8t~ 8v=30+53 8w=30+53 8x-93~ 95=jg+32 96-ae~ ag<3d ah-al~ an<7g ap>5u aq>1 as>1 au>5q av>1 ax-ay>5p az>1 b2>27 b3>5m b4>5n b5>1 b7>5p
	b8>5r ba>5v bb>5t bc>1 bg>5v bh>5x bj>5y bk-bo~ bq>62 br>1 bt>62 bw>1 by>62 bz>1 c1-c2>61 c3>1 c5>1 c7>63 c8>1 cc>1 ck=2s+am cl=2s+am cm=2s+am
	cn=30+2y co=30+2y cp=30+2y cq=32+2y cr=32+2y cs=32+2y ct-d7~ da-dq~ dt=2s+3e du=2s+3e dv=2s+3e dw>1 dy<2p dz<1k e0-f2~ f4<3m f6-fm~ fu>8bv fv>1 fx<4j
	fy>8bs g1>1 g3<5f g4>1x g5>1z g6-ge~ j4<g8 j5<23 j6<g8 j7<g1 j8<1n j9<1m ja<1h jb<g0 jc<fz k8-kd! kg<3h kh<hh ki<hb kj<h7 kk<27 n4-n5<1s n7<1c
	n8=lk+ld n9>38 nj= og>1 oi>1 ok<57 om>1 oo-oq! ou<n7 ov>38 ow-p1! p2>12 p3<k0 p4-p6>11 p7! p8>1s p9! pa-pb>1r pd-pt>w pu! pv-q3>w r3>8 r4<u r5<p r6<d
	r7<6 r8<9 r9<f ra<m rc-ry~ s0<1i s1<1c s2<1b s4<1o s5<1s s7>1 s9<1i sa>1 sd-sf<3m sg-sv>28 sw-tr>w v4-w0~ wa-xq~ xs>f xt-y5~ y8-10u~ 10w! 10x-11y>1c
	11z! 120>f 13b=12d+136 13f<w 13g<n 13k! 156-15b! 163-166! 16d-16t! 17g! 19x=17r+19w 19y=18o+19w 19z=1c7+19w 1a0=18q+19w 1ct! 1e6-1e7! 1fv-1fw!
	1iq-1j3! 1kr-1ks! 1m6-1m7! 1mn! 1ng-1nh! 1nj! 1nv-1nz! 1ow-1p2! 1r6! 1ug=1sl+1to 1uh=1sm+1to 1ui=1sn+1to 1uj=1ss+1to 1uk=1sx+1to 1ul=1sy+1to
	1um=1t7+1to 1un=1tb+1to 1vo! 1vx-1vy! 1w1-1w2! 1wp! 1wx! 1wz-1x1! 1x6-1x7! 1xh-1xi! 1xl-1xm! 1xr-1xy! 1y0-1y3! 1y4=1wh+1x8 1y5=1wi+1x8 1y6!
	1y7=1wv+1x8 1yc-1yd! 1z3-1z4! 1z8! 1zf-1zi! 1zl-1zm! 209! 20h! 20j=20i+20s 20k! 20m=20o+20s 20n! 20q-20r! 20t! 20z-212! 215-216! 21a-21c! 21e-21k!
	21l=1zq+20s 21m=1zr+20s 21n=1zw+20s 21p! 21q=20b+20s 21r-21x! 22f-22o! 22s! 232! 236! 23t! 241! 244! 24a-24b! 24m! 24q! 24u-24v! 24x-25b! 25g-25h!
	25u-260! 268! 26c! 26l-26m! 26p-26q! 27d! 27l! 27o! 27u-27v! 285-286! 289-28a! 28e-28i! 28o-28r! 28s=275+27w 28t=276+27w 28u! 290-291! 29k-29t! 29w!
	2a3-2a5! 2a9! 2ae-2ag! 2aj! 2al! 2ao-2aq! 2at-2av! 2az-2b1! 2be-2bh! 2bn-2bp! 2bt! 2by-2bz! 2c1-2c6! 2c8-2cl! 2d7-2db! 2dp! 2dt! 2eh! 2ey-2ez! 2f9!
	2fd! 2fi-2fo! 2fr! 2fv! 2fy-2fz! 2g4-2g5! 2gg-2gm! 2h9! 2hd! 2i1! 2ic! 2ii-2ij! 2it! 2ix! 2j2-2j8! 2jb-2jf! 2jj! 2jo-2jp! 2k0! 2k4-2kf! 2kt! 2kx! 2md!
	2mh! 2mo-2mr! 2n8-2n9! 2o0! 2o4! 2on-2op! 2pe! 2po! 2pq-2pr! 2pz-2q1! 2q3-2q6! 2qd! 2qf! 2qo-2qt! 2r4-2r5! 2r9-2rk! 2sz=2tp+2sy 2t7-2ta! 2u4-2v4! 2v7!
	2v9! 2vf! 2w4! 2w6! 2wj=2x9+2wi 2wu-2wv! 2x1! 2x3! 2xb! 2xm-2xn! 2xo=2wb+2vt 2xp=2wb+2w1 2xs-2yn! 2z0<1 30j=30i+33r 30o! 30t=30s+33r 30y=30x+33r
	313=312+33r 318=317+33r 31l=30g+33p 31p-31s! 31v=31t+31u 31x=31t+31w 31y=33m+328 31z=33m+31t+328 320=33n+328 321=33n+31t+328 329=31t+328 32r=32q+33r
	32w! 331=330+33r 336=335+33r 33b=33a+33r 33g=33f+33r 33t=32o+33p 33x! 34d! 34r-35r! 3a8-3b9>5ls 3ba! 3bb>5ls 3bc-3bg! 3bh>5ls 3bi-3bj! 3cs<w 3fj= 3fk=
	3m1! 3m6-3m7! 3mf! 3mh! 3mm-3mn! 3nt! 3ny-3nz! 3ox! 3p2-3p3! 3pb! 3pd! 3pi-3pj! 3pz! 3rl! 3rq-3rr! 3tn-3to! 3ul-3un! 3ve-3vj! 3xy-3xz! 3y0-3y5<8
	3y6-3y7! 4g0! 4gt-4gv! 4jd-4jj! 4k6-4ke! 4l3-4lb! 4lw-4m7! 4ml! 4mp! 4ms-4n3! 4ok= 4ol= 4pq-4pr! 4q2-4q7! 4qi-4qn! 4qz= 4r0= 4r1= 4r2= 4r3= 4re-4rj!
	4u1-4u7! 4vf-4vj! 4xi-4xr! 4yn! 4z0-4z3! 4zg-4zj! 4zl-4zn! 50u-50v! 511-51b! 52k-52n! 53e-53j! 53v-53x! 55o-55p! 57j! 58d-58e! 58q-58v! 596-59b!
	59q-59r! 5bl-5bz! 5e5! 5is-5iz! 5ko-5kq! 5l6-5l8! 5mo<4su 5mp<4st 5mq<4sk 5mr-5ms<4si 5mt<4sj 5mu<4sc 5mv<4ro 5mw>r7n 5mx>1 5mz-5n3! 5n4-5oa<2bk
	5ob-5oc! 5od-5of<2bk 5oo-5ov! 5q3-5q7! 5rg<5or 5rh<5l3 5ri<5os 5rk-5rl<5os 5rm<5ed 5rn-5ru<5os 5rw<5ot 5rx<5cq 5ry<5ou 5rz<5ot 5s0-5s1<5os 5s2<5or
	5s3<5pe 5s4-5s5<5bo 5s6<1w 5s7<5ph 5s8-5s9<5pg 5sa<5bl 5sb-5sc<5bk 5sd<5pi 5sf<5pg 5sg<5pf 5sh<5ja 5si<5pf 5sj<5bz 5sk-5sl<1q 5sm<5pi 5sn-5so<5pf
	5sp<1o 5sq<5bf 5sr<5ph 5ss<1j 5st-5sv<52j 5sw-5sx<522 5sy<5q1 5sz<5pt 5t0-5t1<5pr 5t2-5t3<52s 5t4<52f 5t5-5t6<52b 5tk<4zf 5uj<5e1 5uk<5rt 5ul<5e0
	5um<5ny 5un<5dv 5uo<5ru 5up<5du 5uq<5dt 5ur<5dq 5us-5uu<5do 5uv<18 5uw<5cb 5ux<5do 5uy<11 5uz<5cc 5v0<5dn 5v1<5dp 5v2-5v5<5do 5v6<5dm 5v7-5v8<5dd
	5v9<5je 5va-5vb<5d9 5vc<4c 5vd-5ve<5da 5vf<5s1 5vg-5vi<5d8 5vj<553 5xc-61g~ 61m=2p+ji 61n<1m 61q<5vj 61s-64e~ 64o-64v<8 652-653! 654-659<8 65a-65b!
	65k-65r<8 660-667<8 66e-66f! 66g-66l<8 66m-66n! 66w! 66x<8 66y! 66z<8 670! 671<8 672! 673<8 67c-67j<8 67l<5hh 67n<5hi 67p<5hj 67r<5hk 67t<5gt 67v<5gu
	67x<5gv 67y-67z! 680=64g+qh 681=64h+qh 682=64i+qh 683=64j+qh 684=64k+qh 685=64l+qh 686=64m+qh 687=64n+qh 688=64g+qh 689=64h+qh 68a=64i+qh 68b=64j+qh
	68c=64k+qh 68d=64l+qh 68e=64m+qh 68f=64n+qh 68g=65c+qh 68h=65d+qh 68i=65e+qh 68j=65f+qh 68k=65g+qh 68l=65h+qh 68m=65i+qh 68n=65j+qh 68o=65c+qh
	68p=65d+qh 68q=65e+qh 68r=65f+qh 68s=65g+qh 68t=65h+qh 68u=65i+qh 68v=65j+qh 68w=674+qh 68x=675+qh 68y=676+qh 68z=677+qh 690=678+qh 691=679+qh
	692=67a+qh 693=67b+qh 694=674+qh 695=675+qh 696=676+qh 697=677+qh 698=678+qh 699=679+qh 69a=67a+qh 69b=67b+qh 69e=67k+qh 69f=q9+qh 69g=q4+qh 69h!
	69j=69i+qh 69k-69l<8 69m<22 69n<5jj 69o=q9+qh 69p! 69q<5j9 69r-69t! 69u=67o+qh 69v=qf+qh 69w=q6+qh 69x! 69z=69y+qh 6a0<2e 6a1<5jw 6a2<2e 6a3<5jx
	6a4=qf+qh 6a5-6a7! 6ab<5kz 6ac-6ad! 6ag-6ah<8 6ai<2s 6aj<5kc 6ak-6an! 6ar<5kj 6aw-6ax<8 6ay<34 6az<5jy 6b0<7 6b1-6b2! 6b3<68f 6b4-6b5! 6b6=67w+qh
	6b7=qx+qh 6b8=r2+qh 6b9! 6bb=6ba+qh 6bc<3k 6bd<5kd 6be<3i 6bf<5kd 6bg=qx+qh 6bh-6bu! 6bv= 6by-6bz! 6c1<1 6c7! 6ck-6cm! 6co-6cv! 6cz=6cy+6cy
	6d0=6cy+6cy+6cy 6d2=6d1+6d1 6d3=6d1+6d1+6d1 6d8=x+x 6da! 6dj-6dl! 6dz=6cy+6cy+6cy+6cy 6e7! 6e8= 6e9= 6ea= 6eb= 6ec= 6ed-6eh! 6ei= 6ej= 6ek= 6el= 6em=
	6en= 6eo<6dc 6ep<6bs 6eq-6er! 6es-6ex<6dc 6ey<6dr 6ez>bb 6f0<6db 6f1-6f2<6dx 6f3<6c1 6f4-6fd<6ds 6fe<6e7 6ff>av 6fg<6dr 6fh-6fi<6ed 6fk<6cv 6fl<6cs
	6fm<6cj 6fn<6cb 6fo<5yz 6fp<6ct 6fq-6ft<6cr 6fu<6cq 6fv-6fw<6co 6fx<6cm 6fy-6fz<6cl 6g8=36+37 6h1-6hb! 6i9-6ip! 6iq<6fz 6ir=4w+2r 6it-6iu! 6iv<624
	6ix=4w+2u 6iy-6iz<6g3 6j0<6g4 6j1<6g5 6j2<6g6 6j3<6aw 6j4<6g7 6j5<6g8 6j6<6g6 6j7<6g7 6j9<6g7 6ja=32+33 6jd-6jf<6g9 6jg<6ga 6jh<6gb 6jk=37+31
	6jl=38+2t+30 6jm=38+31 6jo<6ga 6jq<5st 6js<6ge 6ju<6gv 6jv<6di 6jw-6jx<6h6 6jz<6h6 6k0-6k1<6h7 6k2>s 6k3<6h2 6k4<6h1 6k5-6k8<5et 6k9<6hc 6kb=2u+2p+3c
	6kc<5to 6kd<5u2 6ke<5u3 6kf<5tr 6kg>5t 6kl<6ht 6km-6kn<6hu 6ko-6kp<6hr 6kw=1d+6dg+1j 6kx=1d+6dg+1l 6ky=1d+6dg+1d+1c 6kz=1d+6dg+1f 6l0=1e+6dg+1f
	6l1=1d+6dg+1h 6l2=1e+6dg+1h 6l3=1f+6dg+1h 6l4=1g+6dg+1h 6l5=1d+6dg+1i 6l6=1h+6dg+1i 6l7=1d+6dg+1k 6l8=1f+6dg+1k 6l9=1h+6dg+1k 6la=1j+6dg+1k 6lb=1d+6dg
	6lc<6if 6ld=2x+2x 6le=2x+2x+2x 6lf=2x+3a 6lg<6i6 6lh=3a+2x 6li=3a+2x+2x 6lj=3a+2x+2x+2x 6lk=2x+3c 6ll<6i9 6lm=3c+2x 6ln=3c+2x+2x 6lo<6io 6lp-6lq<6iy
	6lr<6iq 6ls<6iv 6lt=2x+2x 6lu=2x+2x+2x 6lv=2x+3a 6lw<6im 6lx=3a+2x 6ly=3a+2x+2x 6lz=3a+2x+2x+2x 6m0=2x+3c 6m1<6ip 6m2=3c+2x 6m3=3c+2x+2x 6m4<6j4
	6m5-6m6<6je 6m7<6j6 6mb>1 6mh=1c+6dg+1f 6mk-6mn! 6r0=6qz+6qz 6r1=6qz+6qz+6qz 6r3=6r2+6r2 6r4=6r2+6r2+6r2 6y1-6y2>2jj 756-75r! 763-76n! 76o-76w<75b
	76x=1d+1c 76y=1d+1d 76z=1d+1e 770=1d+1f 771=1d+1g 772=1d+1h 773=1d+1i 774=1d+1j 775=1d+1k 776=1d+1l 777=1e+1c 778=14+1d+15 779=14+1e+15 77a=14+1f+15
	77b=14+1g+15 77c=14+1h+15 77d=14+1i+15 77e=14+1j+15 77f=14+1k+15 77g=14+1l+15 77h=14+1d+1c+15 77i=14+1d+1d+15 77j=14+1d+1e+15 77k=14+1d+1f+15
	77l=14+1d+1g+15 77m=14+1d+1h+15 77n=14+1d+1i+15 77o=14+1d+1j+15 77p=14+1d+1k+15 77q=14+1d+1l+15 77r=14+1e+1c+15 77s-78b! 78c=14+2p+15 78d=14+2q+15
	78e=14+2r+15 78f=14+2s+15 78g=14+2t+15 78h=14+2u+15 78i=14+2v+15 78j=14+2w+15 78k=14+2x+15 78l=14+2y+15 78m=14+2z+15 78n=14+30+15 78o=14+31+15
	78p=14+32+15 78q=14+33+15 78r=14+34+15 78s=14+35+15 78t=14+36+15 78u=14+37+15 78v=14+38+15 78w=14+39+15 78x=14+3a+15 78y=14+3b+15 78z=14+3c+15
	790=14+3d+15 791=14+3e+15 792-79r<76d 79s-7ah<773 7ai<796 8b0=6qz+6qz+6qz+6qz 8dw! 8dx=1p+1p 8dy=1p+1p+1p 8gs=8gt+mw 8l0-8l1! 8ow-8q7>1c 8rk>1 8rm<8af
	8rn<2xy 8ro<89z 8rr-8rv~ 8rx<8bg 8ry<8al 8rz<8bj 8s0<8bi 8s2>1 8s5>1 8sc<8pe 8sd<8p3 8se-8sf<8cf 8sg-8v6~ 8vf>1 8vh>1 8vm>1 8vo-8vs! 8x2! 8x4-8x8!
	8xa-8xb! 8yw-8z2! 8z3<e 8z5-8zi! 907-90f! 90n! 90v! 913! 91b! 91j! 91r! 91z! 927! 95q-95r! 95w-96n! 97e! 97j>c32 99v>m98 99w-9a7! 9a8>64g 9a9>65j
	9aa>65w 9ab>664 9ac>66t 9ad>680 9ae>686 9af>68p 9ag>69e 9ah>6ra 9ai>6sb 9aj>6sg 9ak>6t2 9al>6tl 9am>6u5 9an>6vl 9ao>6w5 9ap>6wf 9aq>70p 9ar>73a
	9as>741 9at>745 9au>74y 9av>756 9aw>75w 9ax>768 9ay>76w 9az>78b 9b0>78s 9b1>79i 9b2>7uh 9b3>7wg 9b4>897 9b5>89t 9b6>8a0 9b7>8aa 9b8>8ar 9b9>8cu
	9ba>8q2 9bb>8rd 9bc>8uo 9bd>8va 9be>8vs 9bf>8wd 9bg>8xu 9bh>8xw 9bi>97x 9bj>986 9bk>98h 9bl>98t 9bm>9c0 9bn>9c7 9bo>9cb 9bp>9fj 9bq>9fs 9br>9g4
	9bs>9gb 9bt>9hz 9bu>9if 9bv>9iw 9bw>9l3 9bx>a17 9by>a2g 9bz>a30 9c0>anj 9c1>ann 9c2>apx 9c3>aqc 9c4>aqo 9c5>ar8 9c6>asa 9c7>ase 9c8>azs 9c9>b0f
	9ca>b1a 9cb>bth 9cc>bva 9cd>bvw 9ce>bxh 9cf>by4 9cg>byc 9ch>byi 9ci>bzx 9cj>c01 9ck>c0w 9cl>cuu 9cm>d78 9cn>d7j 9co>d7n 9cp>d7q 9cq>d7x 9cr>d8e
	9cs>d8f 9ct>dan 9cu>dgm 9cv>dgq 9cw>dq4 9cx>dqd 9cy>drq 9cz>drw 9d0>ds4 9d1>dsb 9d2>dut 9d3>duz 9d4>e1a 9d5>e1g 9d6>e2s 9d7>e38 9d8>e4i 9d9>eb2
	9da>eb8 9db>ebo 9dc>ekq 9dd>eo7 9de>eoc 9df>etd 9dg>evr 9dh>ex0 9di>f7h 9dj>fb5 9dk>fr2 9dl>frs 9dm>ftc 9dn>fuq 9do>fwl 9dp>fwv 9dq>fx0 9dr>fxw
	9ds>fzz 9dt>g08 9du>g9t 9dv>g9z 9dw>ga7 9dx>gaf 9dy>gau 9dz>gb8 9e0>gbb 9e1>gdh 9e2>gdk 9e3>gdp 9e4>h4x 9e5>h5q 9e6>hiq 9e7>hj1 9e8>hjn 9e9>hrh
	9ea>hrt 9eb>htr 9ec>hv0 9ed>iaq 9ee>ib4 9ef>ibi 9eg>icg 9eh>idg 9ei>iiy 9ej>ij9 9ek>il3 9el>iry 9em>iss 9en>iyk 9eo>iz4 9ep>iz8 9eq>j5b 9er>jae
	9es>jdu 9et>jdz 9eu>je3 9ev>k40 9ew>k48 9ex>k8j 9ey>kcs 9ez>kcu 9f0>ke4 9f1>kh0 9f2>khc 9f3>khf 9f4>khl 9f5>kka 9f6>kl7 9f7>klc 9f8>klp 9f9>kqb
	9fa>krp 9fb>krs 9fc>kwu 9fd>kww 9fe>kxe 9ff>l4d 9fg>l5o 9fh>l5u 9fi>l7r 9fj>l80 9fk>l82 9fl>l8b 9fm>l94 9fn>lk2 9fo>lv5 9fp>lve 9fq>lwf 9fr>lx0
	9fs>lx7 9ft>lxg 9fu>lxj 9fv>lym 9fw>lyp 9fx>lz5 9fy>lz9 9fz>lzl 9g0>m0b 9g1>m0p 9g2>m0w 9g3>m2i 9g4>m2w 9g5>m2z 9g6-9hc! 9he<9g4 9iu<10 9iw>6x5
	9ix-9iy>6x7 9j4! 9lj-9lk! 9ln-9lo! 9lr=9l4+9l6 9of=9mb+9mw 9og-9ok! 9ps! 9pt-9pu<6cx 9pv<689 9pw<6cy 9px-9py<689 9pz-9q1<6d0 9q2-9q7<68a 9q8<6cm
	9q9-9qb<6d7 9qc<6cj 9qd-9qm<6d8 9qn-9r7<6b2 9r8= 9r9-9ra<6dt 9rb-9rc<68w 9rd<68t 9re<68s 9rf<68o 9rg<68l 9rh<68k 9ri<6du 9rj<68i 9rk<68h 9rl-9rm<6dw
	9rn<6dv 9ro-9rp<6du 9rq<6dr 9rr<6dq 9rs-9rw<6dp 9rx<6dn 9ry<6dk 9rz<6db 9s0<6d5 9s1<6d1 9s2-9s3<68h 9s4-9s6<6ct 9s7-9s8<6bn 9s9<6bl 9sa-9sb<6bd
	9sc<6bc 9sd<6b3 9se<6b1 9sf! 9si>5m6 9sj>5q1 9sk>5md 9sl>7d2 9sm>5mc 9sn>5na 9so>5mb 9sp>dcp 9sq>5of 9sr>5mm 9ss>5lx 9st>7t8 9su>7f6 9sv>5qz 9uu-9v3!
	9vk=14+3cw+15 9vl=14+3cy+15 9vm=14+3cz+15 9vn=14+3d1+15 9vo=14+3d2+15 9vp=14+3d3+15 9vq=14+3d5+15 9vr=14+3d7+15 9vs=14+3d8+15 9vt=14+3da+15
	9vu=14+3db+15 9vv=14+3dc+15 9vw=14+3dd+15 9vx=14+3de+15 9vy=14+xz4+15 9vz=14+yvs+15 9w0=14+zc4+15 9w1=14+108s+15 9w2=14+10p4+15 9w3=14+115g+15
	9w4=14+1224+15 9w5=14+12ys+15 9w6=14+13f4+15 9w7=14+14bs+15 9w8=14+14s4+15 9w9=14+158g+15 9wa=14+15os+15 9wb=14+1654+15 9wc=14+13p8+15
	9wd=14+1350+13ic+15 9we=14+1350+16f8+15 9wf! 9wg=14+feo+15 9wh=14+fik+15 9wi=14+fex+15 9wj=14+h5n+15 9wk=14+fis+15 9wl=14+g31+15 9wm=14+fer+15
	9wn=14+g2z+15 9wo=14+fh9+15 9wp=14+gg1+15 9wq=14+kco+15 9wr=14+m7f+15 9ws=14+ldg+15 9wt=14+kdk+15 9wu=14+ssx+15 9wv=14+h7j+15 9ww=14+k4l+15
	9wx=14+kkq+15 9wy=14+kcp+15 9wz=14+ny6+15 9x0=14+glp+15 9x1=14+mm1+15 9x2=14+rs1+15 9x3=14+nz1+15 9x4=14+gc4+15 9x5=14+fkz+15 9x6=14+gos+15
	9x7=14+i1y+15 9x8=14+nhf+15 9x9=14+flt+15 9xa=14+rt3+15 9xb=14+ggk+15 9xc=14+nzh+15 9xd=14+fm9+15 9xe=14+pnu+15 9xf=14+po3+15 9xg>6x7 9xh>8qf 9xi>a4h
	9xj>eh4 9xs=34+38+2t 9xt=1e+1d 9xu=1e+1e 9xv=1e+1f 9xw=1e+1g 9xx=1e+1h 9xy=1e+1i 9xz=1e+1j 9y0=1e+1k 9y1=1e+1l 9y2=1f+1c 9y3=1f+1d 9y4=1f+1e 9y5=1f+1f
	9y6=1f+1g 9y7=1f+1h 9y8<6lc 9y9-9ya<6lb 9yb-9yd<6la 9ye<6l9 9yf-9yg<6l8 9yh-9yl<6l7 9ym>o0i 9yn>ox5 9yo>pdg 9yp>qa3 9yq>qqe 9yr>r6p 9ys>s3c 9yt>szz
	9yu>tga 9yv>ucx 9yw>ut8 9yx>v9j 9yy>vpu 9yz>w65 9z0=14c8+y5c 9z1=13p8+13dk 9z2>t9u 9z4>5fk 9z5>5jf 9z6>5fr 9z7>76g 9z8>5jk 9z9>63s 9za>5fh 9zb>63o
	9zc>5hx 9zd>6go 9ze>ada 9zf>c80 9zg>be0 9zh>ae3 9zi>itf 9zj>780 9zk>a51 9zl>al5 9zm>ad3 9zn>dyj 9zo>6m1 9zp>cmc 9zq>hsb 9zr>dza 9zs>6cc 9zt>e2n
	9zu>d5p 9zv>7o8 9zw>ij1 9zx>619 9zy>6he 9zz>bih a00>k11 a01>5m8 a02>647 a03>b7k a04>5eu a05>5fs a06>5et a07>8jj a08>6kr a09>6fm a0a>831 a0b>81n
	a0c>dh3 a0d>5lg a0e>hsp a0f>6g5 a0g>7l8 a0h=1f+1i a0i=1f+1j a0j=1f+1k a0k=1f+1l a0l=1g+1c a0m=1g+1d a0n=1g+1e a0o=1g+1f a0p=1g+1g a0q=1g+1h a0r=1g+1i
	a0s=1g+1j a0t=1g+1k a0u=1g+1l a0v=1h+1c a0w=1d+kco a0x=1e+kco a0y=1f+kco a0z=1g+kco a10=1h+kco a11=1i+kco a12=1j+kco a13=1k+kco a14=1l+kco
	a15=1d+1c+kco a16=1d+1d+kco a17=1d+1e+kco a18=2w+2v a19=2t+36+2v a1a=2t+3a a1b=30+38+2s a1c<fi a1d<fh a1e<fg a1f<ff a1g-a1h<fe a1i<fd a1j<fc a1k<fb
	a1l<fa a1m<f9 a1n<f8 a1o<f7 a1p<f6 a1q<f5 a1r<f4 a1s<f3 a1t<f1 a1u<f0 a1v<ez a1w-a21<ey a22<ew a23<eu a24<es a25<eq a26-a2a<eo a2b<en a2c<em
	a2d-a2i<el a2j-a2m<ek a2n=fl0+gp8 a2o=9lu+9n5+9oc+9mw a2p=9lu+9nv+9n9+9lt a2q=9lu+9o3+9ne+9lu a2r=9lu+9oc+9nv a2s=9lw+9mz+9o3+9m8 a2t=9lw+9o3+9mp
	a2u=9ly+9m1+9o3 a2v=9m0+9mh+9m7+9oc+9mx a2w=9m0+9oc+9m3+9oc a2x=9m2+9o3+9mh a2y=9m2+9oc+9nk a2z=9m3+9lw+9nu a30=9m3+9nt+9mr+9mw a31=9m3+9nx+9nu+9oc
	a32=9m4+9nx+9o3 a33=9m4+9o3+9ni a34=9m6+9m4 a35=9m6+9mz+9oc a36=9m5+9np+9nu+9oc a37=9m6+9nv+9mo+9oc a38=9m5+9nx a39=9m5+9nx+9m8+9nt+9nk
	a3a=9m5+9nx+9nl+9oc+9mw+9nv a3b=9m5+9nx+9nz+9mr+9mw a3c=9m8+9nt+9nk a3d=9m8+9nt+9nk+9mw+9o3 a3e=9m7+9nv+9mk+9lw+9nx a3f=9m7+9nx+9oc+9n1
	a3g=9m9+9oc+9mh a3h=9mb+9nv+9my a3i=9mb+9oc+9nh a3j=9md+9lw+9m7+9nv a3k=9md+9o3+9mp+9oc+9nk a3l=9mf+9nu+9o3+9m8 a3m=9mj+9o3+9mp a3n=9mj+9o3+9mw
	a3o=9mo+9oc+9mh a3p=9mv+9mf a3q=9mx+9nv a3r=9mw+9o3 a3s=9my+9n2 a3t=9n2+9mr+9mw a3u=9n3+9lw+9ms a3v=9n5+9oc+9mj+9o3+9mw a3w=9n5+9oc+9ms
	a3x=9n4+9oc+9nw+9nv a3y=9n8+9lu+9mh+9mw+9nv a3z=9n8+9m7+9nv a40=9n8+9mb a41=9n7+9nv a42=9n9+9lt+9nt+9mr+9mx a43=9n9+9lv+9oc+9mw
	a44=9na+9mr+9mf+9lz+9nv a45=9n9+9nt+9o3 a46=9nc+9m7+9mn+9oc+9nv a47=9ne+9ml a48=9ne+9mz+9n6 a49=9nc+9nv+9ms a4a=9ne+9o3+9mh a4b=9ne+9oc+9mg
	a4c=9nd+9oc+9mn a4d=9nh+9lw+9o3+9mw a4e=9ng+9nv+9mw a4f=9nf+9o3 a4g=9nh+9o3+9mx a4h=9nf+9oc+9nv a4i=9nf+9oc+9o3 a4j=9ni+9lw+9m7+9nx a4k=9ni+9lw+9nv
	a4l=9ni+9mr+9n3 a4m=9ni+9nv+9m7 a4n=9ni+9o3+9mf+9nr+9o3 a4o=9nj+9m7+9nx+9o3 a4p=9nj+9nu a4q=9nj+9nu+9n4+9oc+9nv a4r=9nl+9m4 a4s=9nl+9m4+9mw+9o3
	a4t=9nl+9oc+9mw+9nv a4u=9no+9oc+9mx a4v=9no+9oc+9nv a4w=9nq+9lu+9o3 a4x=9nu+9mr+9mw+9nv a4y=9nu+9nt a4z=9nv+9n8+9oc a50=9nv+9oc+9na+9nv a51=9nw+9nk
	a52=9nw+9o3+9mw+9ma+9o3 a53=9nz+9mr+9mw a54=1c+m9l a55=1d+m9l a56=1e+m9l a57=1f+m9l a58=1g+m9l a59=1h+m9l a5a=1i+m9l a5b=1j+m9l a5c=1k+m9l a5d=1l+m9l
	a5e=1d+1c+m9l a5f=1d+1d+m9l a5g=1d+1e+m9l a5h=1d+1f+m9l a5i=1d+1g+m9l a5j=1d+1h+m9l a5k=1d+1i+m9l a5l=1d+1j+m9l a5m=1d+1k+m9l a5n=1d+1l+m9l
	a5o=1e+1c+m9l a5p=1e+1d+m9l a5q=1e+1e+m9l a5r=1e+1f+m9l a5s=1e+1g+m9l a5t=2w+34+2p a5u=2s+2p a5v=2p+39 a5w=2q+2p+36 a5x=33+3a a5y=34+2r a5z=2s+31
	a60=2s+31+1e a61=2s+31+1f a62=2x+39 a63=inn+jdc a64=k6l+gp8 a65=hlz+l7n a66=k5q+lh7 a67=kkq+irz+fmi+ny6 a68=34+2p a69=32+2p a6a=qk+2p a6b=31+2p
	a6c=2z+2p a6d=2z+2q a6e=31+2q a6f=2v+2q a6g=2r+2p+30 a6h=2z+2r+2p+30 a6i=34+2u a6j=32+2u a6k=qk+2u a6l=qk+2v a6m=31+2v a6n=2z+2v a6o=2w+3e
	a6p=2z+2w+3e a6q=31+2w+3e a6r=2v+2w+3e a6s=38+2w+3e a6t=qk+30 a6u=31+30 a6v=2s+30 a6w=2z+30 a6x=2u+31 a6y=32+31 a6z=qk+31 a70=31+31 a71=2r+31
	a72=2z+31 a73=31+31+1e a74=2r+31+1e a75=31+1e a76=2z+31+1e a77=31+31+1f a78=2r+31+1f a79=31+1f a7a=2z+31+1f a7b=31+6qd+37 a7c=31+6qd+37+1e a7d=34+2p
	a7e=2z+34+2p a7f=31+34+2p a7g=2v+34+2p a7h=36+2p+2s a7i=36+2p+2s+6qd+37 a7j=36+2p+2s+6qd+37+1e a7k=34+37 a7l=32+37 a7m=qk+37 a7n=31+37 a7o=34+3a
	a7p=32+3a a7q=qk+3a a7r=31+3a a7s=2z+3a a7t=31+3a a7u=34+3b a7v=32+3b a7w=qk+3b a7x=31+3b a7y=2z+3b a7z=31+3b a80=2z+qx a81=31+qx a82! a83=2q+35
	a84=2r+2r a85=2r+2s a86=2r+6qd+2z+2v a87! a88=2s+2q a89=2v+3d a8a=2w+2p a8b=2w+34 a8c=2x+32 a8d=2z+2z a8e=2z+31 a8f=2z+38 a8g=30+31 a8h=30+32
	a8i=30+33+2v a8j=30+3c a8k=31+2q a8l=31+2x+30 a8m=31+33+30 a8n=34+2w a8o! a8p=34+34+31 a8q=34+36 a8r=37+36 a8s=37+3a a8t=3b+2q a8u=3a+6qd+31
	a8v=2p+6qd+31 a8w=1d+k4l a8x=1e+k4l a8y=1f+k4l a8z=1g+k4l a90=1h+k4l a91=1i+k4l a92=1j+k4l a93=1k+k4l a94=1l+k4l a95=1d+1c+k4l a96=1d+1d+k4l
	a97=1d+1e+k4l a98=1d+1f+k4l a99=1d+1g+k4l a9a=1d+1h+k4l a9b=1d+1i+k4l a9c=1d+1j+k4l a9d=1d+1k+k4l a9e=1d+1l+k4l a9f=1e+1c+k4l a9g=1e+1d+k4l
	a9h=1e+1e+k4l a9i=1e+1f+k4l a9j=1e+1g+k4l a9k=1e+1h+k4l a9l=1e+1i+k4l a9m=1e+1j+k4l a9n=1e+1k+k4l a9o=1e+1l+k4l a9p=1f+1c+k4l a9q=1f+1d+k4l
	a9r=2v+2p+30 wi5-wi7! wjr-wjz! wto-wu7! wu8-wvg~ ww0-wwq~ wws<w2a wwt<w29 wzc-wzj! x0i-x0u~ x0y-x2m~ x2o<1 x2x>1 x2z>1 x31<r9g x32-x3a~ x3f>1 x3h<wmg
	x3k>1 x3m>1 x3q-x48~ x4a<wn8 x4b<wnj x4c<wnf x4d<wn5 x4e<wn8 x4g<wlu x4h<wmi x4i<wlx x4j>ps x4k-x4y~ x50<1c x51<wn7 x52<raw x53>1 x55>1 x57<wo7
	x58-x5m~ x5o<wu9 x5p<wo6 x5q-x5t! x5u<wo6 x5v-x68! x69<x32 x6a<x3j x6b<x3h x6c<x37 x6d>1 x6g<wy9 x6h<wx2 x7x-x7z! x8a-x8f! xa0-xa7! xc6-xcd! xcq-xcv!
	xg4-xge! xh9-xhb! xji! xju-xjx! xkv! xmf-xmn! xn2-xn3! xne-xnf! xqb-xqy! xrr-xs0! xs7-xs8! xsf-xsg! xsn-xsv! xt3! xtb! xuk<tx xul<12 xum<xdf xun<d
	xux<xcs xv0-xv1<x xv2-xv3! xv4-xxb<tzk xym-xyn! xyy-xz3! 16lg-16lr! 16mf-16mi! 16nw-16nz! 188w-1d6n! 1d6o<lh4 1d6p<sul 1d6q<kzc 1d6r<ldn 1d6s<rar
	1d6t<xqr 1d6u<wm9 1d6v<hnv 1d6w<hnw 1d6x<vjs 1d6y<ke1 1d6z<was 1d70<vk4 1d71<tuf 1d72<pt1 1d73<o0a 1d74<moh 1d75<mdz 1d76<m56 1d77<kn8 1d78<s9e
	1d79<rne 1d7a<qwt 1d7b<qbd 1d7c<n2z 1d7d<khb 1d7e<isp 1d7f<xp5 1d7g<wpz 1d7h<s2h 1d7i<qo3 1d7j<mpe 1d7k<hz6 1d7l<us1 1d7m<r3r 1d7n<ms6 1d7o<m2o
	1d7p<tp8 1d7q<nke 1d7r<mbs 1d7s<uhq 1d7t<suq 1d7u<rls 1d7v<qi7 1d7w<km6 1d7x<xif 1d7y<x2v 1d7z<wup 1d80<tbg 1d81<s4e 1d82<qoy 1d83<pqk 1d84<nxv
	1d85<mr3 1d86<moq 1d87<l6w 1d88<jd2 1d89<iiy 1d8a<i0w 1d8b<pf3 1d8c<p8d 1d8d<of1 1d8e<n79 1d8f<k6z 1d8g<hxd 1d8h<lt7 1d8i<voj 1d8j<ugv 1d8k<oo4
	1d8l<nuv 1d8m<qn8 1d8n<pdp 1d8o<lfq 1d8p<jf6 1d8q<voy 1d8r<uzt 1d8s<sah 1d8t<rjn 1d8u<rb3 1d8v<oio 1d8w<obd 1d8x<jk6 1d8y<ww0 1d8z<nuw 1d90<x2w
	1d91<x3d 1d92<p4q 1d93<oex 1d94<n6v 1d95<jj8 1d96<lp6 1d97<tqk 1d98<sbe 1d99<lsv 1d9a<xt1 1d9b<v3s 1d9c<ua6 1d9d<qfu 1d9e<q2a 1d9f<wuk 1d9g<pd5
	1d9h<xie 1d9i<ud9 1d9j<xui 1d9k<rrw 1d9l<t81 1d9m<ojs 1d9n<wq0 1d9o<vta 1d9p<prg 1d9q<n51 1d9r<lvp 1d9s<rzq 1d9t<kw1 1d9u<ru2 1d9v<tpx 1d9w<nf3
	1d9x<tlh 1d9y<q35 1d9z<xqh 1da0<x73 1da1<x4g 1da2<smx 1da3<olw 1da4<nil 1da5<luz 1da6<khb 1da7<wwa 1da8<wn2 1da9<vm6 1daa<uja 1dab<t6m 1dac<r5y
	1dad<pcr 1dae<jq1 1daf<isd 1dag<hyp 1dah<hx7 1dai<wz3 1daj<szp 1dak<s2d 1dal<kyz 1dam<umy 1dan<u0v 1dao<txs 1dap<tfb 1daq<rcf 1dar<qx6 1das<qa3
	1dat<p8r 1dau<of6 1dav<nxk 1daw<l0y 1dax<n1n 1day<ktz 1daz<k7l 1db0<x39 1db1<wze 1db2<wkh 1db3<r13 1db4<mam 1db5<lx3 1db6<ul5 1db7<ucu 1db8<tnt
	1db9<s1j 1dba<ors 1dbb<qia 1dbc<xqc 1dbd<w4w 1dbe<v5v 1dbf<usx 1dbg<uc0 1dbh<qgr 1dbi<qbp 1dbj<o45 1dbk<nze 1dbl<kfx 1dbm<ji4 1dbn<jfv 1dbo<ja4
	1dbp<xm2 1dbq<pag 1dbr<kjn 1dbs<jk0 1dbt<u6w 1dbu<xtg 1dbv<xcx 1dbw<v66 1dbx<v3y 1dby<t9h 1dbz<se5 1dc0<quq 1dc1<pz3 1dc2<n2e 1dc3<ksn 1dc4<htj
	1dc5<t31 1dc6<jo8 1dc7<x1a 1dc8<swd 1dc9<st2 1dca<rrd 1dcb<rhr 1dcc<qf7 1dcd<q5w 1dce<pk3 1dcf<on3 1dcg<j8y 1dch<x9g 1dci<tyc 1dcj<jmj 1dck<xih
	1dcl<uyk 1dcm<rn0 1dcn<l2l 1dco<uh9 1dcp<u51 1dcq<ssj 1dcr<qj8 1dcs<jme 1dct<x4k 1dcu<wr3 1dcv<v3u 1dcw<t71 1dcx<syb 1dcy<soq 1dcz<rum 1dd0<qfy
	1dd1<q2r 1dd2<o6l 1dd3<mc8 1dd4<mbr 1dd5<kkd 1dd6<jk8 1dd7<wx8 1dd8<rhu 1dd9<wr4 1dda<qvy 1ddb<qc7 1ddc<mwm 1ddd<jm6 1dde<ihn 1ddf<i1g 1ddg<swt
	1ddh<roq 1ddi<npq 1ddj<p4c 1ddk<p20 1ddl<orr 1ddm<qpm 1ddn<r4y 1ddo<lus 1ddp<xtp 1ddq<ngo 1ddr<x51 1dds<x6h 1ddt<uor 1ddu<tv3 1ddv<oq5 1ddw<vb3
	1ddx<rtz 1ddy<t3m 1ddz<l3g 1de0<mgs 1de1<jp8 1de2<m7z 1de3<uns 1de4<xcc 1de5<wgd 1de8<vxy 1dea<t5q 1ded<x87 1dee<qng 1def<pxp 1deg<pgc 1deh<pff
	1dei<pf9 1dej<pe4 1dek<jie 1del<orj 1dem<o69 1deo<mxa 1deq<lyi 1det<kx9 1deu<krt 1dey<j7f 1dez<j73 1df0<j5w 1df1<i9l 1df2<ksw 1df3<jnc 1df4<xoi
	1df5<xfu 1df6<xd1 1df7<x2i 1df8<x1s 1df9<wys 1dfa<wih 1dfb<wfl 1dfc<wcw 1dfd<vzt 1dfe<vwy 1dff<v6f 1dfg<v66 1dfh<ucp 1dfi<u6u 1dfj<u5t 1dfk<u32
	1dfl<tf6 1dfm<tb4 1dfn<t6a 1dfo<ssf 1dfp<rta 1dfq<ros 1dfr<rhh 1dfs<r16 1dft<qvy 1dfu<qi0 1dfv<pmi 1dfw<phq 1dfx<phg 1dfy<phi 1dfz<phb 1dg0<ph6
	1dg1<ph0 1dg2-1dg3<pfp 1dg4<pas 1dg5<p90 1dg6<p06 1dg7<okj 1dg8<ojz 1dg9<oig 1dga<oa0 1dgb<o5y 1dgc<nsf 1dgd<nok 1dge<nol 1dgf<nbc 1dgg<mds 1dgh<ma3
	1dgi<m01 1dgj<lyi 1dgk<ln5 1dgl<llp 1dgm<l2o 1dgn<kz3 1dgo<jnp 1dgp<jfu 1dgq<je7 1dgr<ueu 1dgs>1sw2 1dgt<nrp 1dgu-1dgv! 1dgw<y16 1dgx<xbw 1dgy<xe2
	1dgz<xrn 1dh0<xf3 1dh1<xdh 1dh2<x4f 1dh3<x31 1dh4<wkb 1dh5<wmc 1dh6<wkh 1dh7<wih 1dh8<w0y 1dh9<vyi 1dha<vui 1dhb<vu3 1dhc<vmm 1dhd<vh5 1dhe<ur4
	1dhf<uqy 1dhg<umz 1dhh<ul4 1dhi<ucu 1dhj<u9l 1dhk<ubk 1dhl<u7v 1dhm<u96 1dhn<u55 1dho<u3c 1dhp<ts9 1dhq<tpu 1dhr<tod 1dhs<th6 1dht<t99 1dhu<t4r
	1dhv<t4o 1dhw<t32 1dhx<s9o 1dhy<s7w 1dhz<rx2 1di0<rlp 1di1<rm6 1di2<rjs 1di3<rct 1di4<r3i 1di5<pva 1di6<qy1 1di7<quo 1di8<qra 1di9<qi8 1dia<qe4
	1dib<qco 1dic<q6f 1did<q6e 1die<q1o 1dif<q18 1dig<q0k 1dih<py7 1dii<pyi 1dij<pnj 1dik<pa3 1dil<p2l 1dim<oxf 1din<or8 1dio<on0 1dip<odv 1diq<o8d
	1dir<nkx 1dis<ngl 1dit<mrg 1diu<met 1div<mcx 1diw<mci 1dix<m4a 1diy<m2q 1diz<m40 1dj0<m2j 1dj1<m2n 1dj2<m35 1dj3<m12 1dj4<lyu 1dj5<lo9 1dj6<l8q
	1dj7<l01 1dj8<krv 1dj9<klr 1dja<jt6 1djb<jqc 1djc<jn6 1djd<jji 1dje<jij 1djf<ji8 1djg<jgx 1djh<iwr 1dji<i0i 1djj>1njv 1djk>1njo 1djl>1ptw 1djm<11rp
	1djn<10vv 1djo<10uz 1djp>1vuc 1djq>1xx6 1djr>24n0 1djs<i39 1djt<i17 1dju-1dkv! 1dkw=2u+2u 1dkx=2u+2x 1dky=2u+30 1dkz=2u+2u+2x 1dl0=2u+2u+30 1dl1=37+38
	1dl2=37+38 1dl3-1dle! 1dlf=12s+12u 1dlg=12s+12d 1dlh=12s+12j 1dli=132+12u 1dlj=12s+12l 1dlk-1dlo! 1dlp=15l+14k 1dlr=16a+14n 1dls<1cfy 1dlt<1cgh
	1dlu-1dlv<1cgf 1dlw-1dly<1cg9 1dlz<1cfz 1dm0<1cfy 1dm1<1dku 1dm2=161+14x 1dm3=161+14y 1dm4=161+14s+14x 1dm5=161+14s+14y 1dm6=15c+14n 1dm7=15c+14o
	1dm8=15c+14s 1dm9=15d+14s 1dma=15e+14s 1dmb=15f+14s 1dmc=15g+14s 1dmd=15h+14s 1dme=15i+14s 1dmf! 1dmg=15k+14s 1dmh=15l+14s 1dmi=15m+14s 1dmj=15n+14s
	1dmk=15o+14s 1dml! 1dmm=15q+14s 1dmn! 1dmo=15s+14s 1dmp=15t+14s 1dmq! 1dmr=15v+14s 1dms=15w+14s 1dmt! 1dmu=15y+14s 1dmv=15z+14s 1dmw=160+14s
	1dmx=161+14s 1dmy=162+14s 1dmz=15h+14p 1dn0=15d+14v 1dn1=15n+14v 1dn2=15w+14v 1dn3=15c+15o 1dn4<1cdb 1dn5<1cdc 1dn6<1cd3 1dn7<1cd4 1dn8<1cd5 1dn9<1cd6
	1dna<1cd4 1dnb<1cd5 1dnc<1cd6 1dnd<1cd7 1dne<1cd6 1dnf<1cd7 1dng<1cd8 1dnh<1cd9 1dni<1cdg 1dnj<1cdh 1dnk<1cdi 1dnl<1cdj 1dnm<1cdf 1dnn<1cdg 1dno<1cdh
	1dnp<1cdi 1dnq<1cdp 1dnr<1cdq 1dns<1cdr 1dnt<1cds 1dnu<1ccm 1dnv<1ccn 1dnw<1cco 1dnx<1ccp 1dny<1cco 1dnz<1ccp 1do0<1ccq 1do1<1ccr 1do2<1cdq 1do3<1cdr
	1do4<1cds 1do5<1cdt 1do6<1cdv 1do7<1cdw 1do8<1cdx 1do9<1cdy 1doa<1cdw 1dob<1cdx 1doc<1cdy 1dod-1doe<1cdz 1dof<1ce0 1dog<1ce1 1doh<1ce2 1doi<1cdx
	1doj<1cdy 1dok<1ce0 1dol<1ce1 1dom<1ce0 1don<1ce1 1doo<1ce8 1dop<1ce9 1doq<1cdu 1dor<1cdv 1dos<1ce3 1dot<1ce4 1dou<1cdh 1dov<1cdi 1dow<1cdj 1dox<1cdk
	1doy<1cdf 1doz<1cdg 1dp0<1cdh 1dp1<1cdi 1dp2<1cdf 1dp3<1cdg 1dp4<1cdh 1dp5<1cdi 1dp6<1cdl 1dp7<1cdm 1dp8<1cdn 1dp9<1cdo 1dpa<1cdg 1dpb-1dpc<1cdh
	1dpd<1cdi 1dpe<1cdj 1dpf<1cdk 1dpg<1cdg 1dph-1dpi<1cdh 1dpj<1cdi 1dpk<1cdj 1dpl<1cdk 1dpm<1cdo 1dpn<1cdp 1dpo<1cdq 1dpp<1cdr 1dpq<1cd8 1dpr-1dps<1cd9
	1dpt<1cda 1dqr<1cfa 1dqs<1cfb 1dqt<1cfc 1dqu<1cfd 1dqv<1ceo 1dqw<1cep 1dqx<1cer 1dqy<1ces 1dqz<1cer 1dr0<1ces 1dr1=1c7+19w 1dr2<1cer 1dr3<1ces
	1dr4<1cez 1dr5<1cf0 1dr6<1cex 1dr7<1cey 1dr8<1ces 1dr9<1cet 1dra<1ceu 1drb<1cev 1drc<1cin 1drd<1cio 1dre=17q+17r 1drf=17q+17r 1drg=17q+1cl
	1drh=17q+1cl 1dri=17q+18o 1drj=17q+18o 1drk=17q+1c7 1drl=17q+1c7 1drm=17q+1c6 1drn=17q+1c6 1dro=17q+1c8 1drp=17q+1c8 1drq=17q+1cg 1drr=17q+1cg
	1drs=17q+1cg 1drt=17q+18p 1dru=17q+18p 1drv=17q+18p 1drw<1cfk 1drx<1cfl 1dry<1cfm 1drz<1cfn 1ds0=17q+17w 1ds1=17q+17x 1ds2=17q+18l 1ds3=17q+18p
	1ds4=17q+18q 1ds5=17s+17w 1ds6=17s+17x 1ds7=17s+17y 1ds8=17s+18l 1ds9=17s+18p 1dsa=17s+18q 1dsb=17u+17w 1dsc=17u+17x 1dsd=17u+17y 1dse=17u+18l
	1dsf=17u+18p 1dsg=17u+18q 1dsh=17v+17w 1dsi=17v+18l 1dsj=17v+18p 1dsk=17v+18q 1dsl=17w+17x 1dsm=17w+18l 1dsn=17x+17w 1dso=17x+18l 1dsp=17y+17w
	1dsq=17y+17x 1dsr=17y+18l 1dss=183+17w 1dst=183+17x 1dsu=183+17y 1dsv=183+18l 1dsw=185+17x 1dsx=185+18l 1dsy=186+17w 1dsz=186+17x 1dt0=186+17y
	1dt1=186+18l 1dt2=187+17x 1dt3=187+18l 1dt4=188+18l 1dt5=189+17w 1dt6=189+18l 1dt7=18a+17w 1dt8=18a+18l 1dt9=18h+17w 1dta=18h+17x 1dtb=18h+17y
	1dtc=18h+18l 1dtd=18h+18p 1dte=18h+18q 1dtf=18i+17x 1dtg=18i+18l 1dth=18i+18p 1dti=18i+18q 1dtj=18j+17r 1dtk=18j+17w 1dtl=18j+17x 1dtm=18j+17y
	1dtn=18j+18k 1dto=18j+18l 1dtp=18j+18p 1dtq=18j+18q 1dtr=18k+17w 1dts=18k+17x 1dtt=18k+17y 1dtu=18k+18l 1dtv=18k+18p 1dtw=18k+18q 1dtx=18l+17w
	1dty=18l+17x 1dtz=18l+17y 1du0=18l+18l 1du1=18l+18p 1du2=18l+18q 1du3=18m+17w 1du4=18m+17x 1du5=18m+17y 1du6=18m+18l 1du7=18m+18p 1du8=18m+18q
	1du9=18n+17w 1dua=18n+18l 1dub=18n+18p 1duc=18n+18q 1dud=18q+17w 1due=18q+17x 1duf=18q+17y 1dug=18q+18l 1duh=18q+18p 1dui=18q+18q 1duj=180+19s
	1duk=181+19s 1dul=18p+19s 1dum-1dur! 1dus=17q+181 1dut=17q+182 1duu=17q+18l 1duv=17q+18m 1duw=17q+18p 1dux=17q+18q 1duy=17s+181 1duz=17s+182
	1dv0=17s+18l 1dv1=17s+18m 1dv2=17s+18p 1dv3=17s+18q 1dv4=17u+181 1dv5=17u+182 1dv6=17u+18l 1dv7=17u+18m 1dv8=17u+18p 1dv9=17u+18q 1dva=17v+181
	1dvb=17v+182 1dvc=17v+18l 1dvd=17v+18m 1dve=17v+18p 1dvf=17v+18q 1dvg=18h+18p 1dvh=18h+18q 1dvi=18i+18p 1dvj=18i+18q 1dvk=18j+17r 1dvl=18j+18k
	1dvm=18j+18l 1dvn=18j+18p 1dvo=18j+18q 1dvp=18k+18l 1dvq=18k+18p 1dvr=18k+18q 1dvs=18l+17r 1dvt=18l+18l 1dvu=18m+181 1dvv=18m+182 1dvw=18m+18l
	1dvx=18m+18m 1dvy=18m+18p 1dvz=18m+18q 1dw0=18p+19s 1dw1=18q+181 1dw2=18q+182 1dw3=18q+18l 1dw4=18q+18m 1dw5=18q+18p 1dw6=18q+18q 1dw7=17q+17w
	1dw8=17q+17x 1dw9=17q+17y 1dwa=17q+18l 1dwb=17q+18n 1dwc=17s+17w 1dwd=17s+17x 1dwe=17s+17y 1dwf=17s+18l 1dwg=17s+18n 1dwh=17u+17w 1dwi=17u+17x
	1dwj=17u+17y 1dwk=17u+18l 1dwl=17u+18n 1dwm=17v+18l 1dwn=17w+17x 1dwo=17w+18l 1dwp=17x+17w 1dwq=17x+18l 1dwr=17y+17w 1dws=17y+18l 1dwt=183+17w
	1dwu=183+17x 1dwv=183+17y 1dww=183+18l 1dwx=185+17x 1dwy=185+17y 1dwz=185+18l 1dx0=186+17w 1dx1=186+17x 1dx2=186+17y 1dx3=186+18l 1dx4=187+17x
	1dx5=188+18l 1dx6=189+17w 1dx7=189+18l 1dx8=18a+17w 1dx9=18a+18l 1dxa=18h+17w 1dxb=18h+17x 1dxc=18h+17y 1dxd=18h+18l 1dxe=18i+17x 1dxf=18i+18l
	1dxg=18j+17w 1dxh=18j+17x 1dxi=18j+17y 1dxj=18j+18k 1dxk=18j+18l 1dxl=18k+17w 1dxm=18k+17x 1dxn=18k+17y 1dxo=18k+18l 1dxp=18k+18n 1dxq=18l+17w
	1dxr=18l+17x 1dxs=18l+17y 1dxt=18l+18l 1dxu=18m+17w 1dxv=18m+17x 1dxw=18m+17y 1dxx=18m+18l 1dxy=18m+18n 1dxz=18n+17w 1dy0=18n+18l 1dy1=18n+19s
	1dy2=18q+17w 1dy3=18q+17x 1dy4=18q+17y 1dy5=18q+18l 1dy6=18q+18n 1dy7=17q+18l 1dy8=17q+18n 1dy9=17s+18l 1dya=17s+18n 1dyb=17u+18l 1dyc=17u+18n
	1dyd=17v+18l 1dye=17v+18n 1dyf=183+18l 1dyg=183+18n 1dyh=184+18l 1dyi=184+18n 1dyj=18j+18k 1dyk=18j+18l 1dyl=18k+18l 1dym=18m+18l 1dyn=18m+18n
	1dyo=18q+18l 1dyp=18q+18n 1dyq=18g+18u+18x 1dyr=18g+18v+18x 1dys=18g+18w+18x 1dyt=187+18p 1dyu=187+18q 1dyv=189+18p 1dyw=189+18q 1dyx=18a+18p
	1dyy=18a+18q 1dyz=183+18p 1dz0=183+18q 1dz1=184+18p 1dz2=184+18q 1dz3=17x+18p 1dz4=17x+18q 1dz5=17w+18p 1dz6=17w+18q 1dz7=17y+18p 1dz8=17y+18q
	1dz9=185+18p 1dza=185+18q 1dzb=186+18p 1dzc=186+18q 1dzd=184+17w 1dze=184+17x 1dzf=184+17y 1dzg=184+18l 1dzh=184+181 1dzi=183+181 1dzj=185+181
	1dzk=186+181 1dzl=187+18p 1dzm=187+18q 1dzn=189+18p 1dzo=189+18q 1dzp=18a+18p 1dzq=18a+18q 1dzr=183+18p 1dzs=183+18q 1dzt=184+18p 1dzu=184+18q
	1dzv=17x+18p 1dzw=17x+18q 1dzx=17w+18p 1dzy=17w+18q 1dzz=17y+18p 1e00=17y+18q 1e01=185+18p 1e02=185+18q 1e03=186+18p 1e04=186+18q 1e05=184+17w
	1e06=184+17x 1e07=184+17y 1e08=184+18l 1e09=184+181 1e0a=183+181 1e0b=185+181 1e0c=186+181 1e0d=184+17w 1e0e=184+17x 1e0f=184+17y 1e0g=184+18l
	1e0h=183+18n 1e0i=184+18n 1e0j=187+18l 1e0k=183+17w 1e0l=183+17x 1e0m=183+17y 1e0n=184+17w 1e0o=184+17x 1e0p=184+17y 1e0q=187+18l 1e0r=188+18l
	1e0s=17r+18r 1e0t=17r+18r 1e1c=17u+17w+18l 1e1d=17u+17x+17w 1e1e=17u+17x+17w 1e1f=17u+17x+18l 1e1g=17u+17y+18l 1e1h=17u+18l+17w 1e1i=17u+18l+17x
	1e1j=17u+18l+17y 1e1k=17w+18l+17x 1e1l=17w+18l+17x 1e1m=17x+18l+18q 1e1n=17x+18l+18p 1e1o=183+17x+17w 1e1p=183+17w+17x 1e1q=183+17w+18p
	1e1r=183+18l+17x 1e1s=183+18l+17x 1e1t=183+18l+17w 1e1u=183+18l+18l 1e1v=183+18l+18l 1e1w=185+17x+17x 1e1x=185+17x+17x 1e1y=185+18l+18l
	1e1z=184+17x+18l 1e20=184+17x+18l 1e21=184+17w+18q 1e22=184+18l+17y 1e23=184+18l+17y 1e24=184+18l+18l 1e25=184+18l+18l 1e26=186+17x+18p
	1e27=186+17y+18l 1e28=186+17y+18l 1e29=187+18l+17x 1e2a=187+18l+17x 1e2b=187+18l+18l 1e2c=187+18l+18q 1e2d=189+17w+18l 1e2e=189+18l+18l
	1e2f=189+18l+18l 1e2g=189+18l+18p 1e2h=18a+18l+18l 1e2i=18a+18l+18q 1e2j=18a+18l+18p 1e2k=18h+17y+18l 1e2l=18h+17y+18l 1e2m=18i+18l+17x
	1e2n=18i+18l+18l 1e2o=18k+17x+18l 1e2p=18k+17x+18q 1e2q=18k+17x+18p 1e2r=18k+17w+17w 1e2s=18k+17w+17w 1e2t=18k+17y+18l 1e2u=18k+17y+18l
	1e2v=18k+18l+17x 1e2w=18k+18l+17x 1e2x=18l+17x+17w 1e2y=18l+17x+18l 1e2z=18l+17x+18q 1e30=18l+17w+17x 1e31=18l+17w+18l 1e32=18l+17y+17w
	1e33=18l+17y+18l 1e36=18l+17w+17y 1e37=18n+18l+17w 1e38=18n+18l+18l 1e39=18m+17x+18l 1e3a=18m+17x+18p 1e3b=18m+17w+18l 1e3c=18m+17w+18l
	1e3d=18m+17w+18p 1e3e=18m+18l+18q 1e3f=18m+18l+18p 1e3g=18q+18l+18l 1e3h=18q+18l+18l 1e3i=17s+17y+18q 1e3j=17u+17w+18q 1e3k=17u+17w+18p
	1e3l=17u+17y+18q 1e3m=17u+17y+18p 1e3n=17u+18l+18q 1e3o=17u+18l+18p 1e3p=17w+18l+18q 1e3q=17w+17x+18p 1e3r=17w+18l+18p 1e3s=183+17y+18p
	1e3t=185+17x+18q 1e3u=184+17x+18q 1e3v=186+17x+18q 1e3w=18k+17w+18q 1e3x=18k+18l+18q 1e3y=18q+17x+18q 1e3z=18q+17w+18q 1e40=18q+18l+18q
	1e41=18l+18l+18q 1e42=18i+18l+18q 1e43=18m+17x+18q 1e44=18i+18l+17x 1e45=18k+17x+18l 1e46=189+18l+18q 1e47=18j+18l+18q 1e48=18m+17w+17x
	1e49=18l+17y+18q 1e4a=18k+17w+18l 1e4b=18j+18l+18l 1e4c=18k+17w+18l 1e4d=18m+17w+17x 1e4e=17w+17x+18q 1e4f=17x+17w+18q 1e4g=18l+17w+18q
	1e4h=18h+18l+18q 1e4i=17s+17x+18q 1e4j=18j+18l+18l 1e4k=189+17w+18l 1e4l=185+18l+18l 1e4m=183+17y+18q 1e4n=18m+17w+18q 1e4w-1e5r! 1e5s=185+18k+1ci
	1e5t=18i+18k+1ci 1e5u=17r+18k+18k+18n 1e5v=17r+18j+17s+181 1e5w=18l+17x+18l+17z 1e5x=185+18k+189+18l 1e5y=181+183+18o+18k 1e5z=189+18k+18q+18n
	1e60=18o+183+18k+18l 1e61=185+18k+18p 1e62-1e63! 1e64=181+1cc+17r+18k 1e68= 1e69= 1e6a= 1e6b= 1e6c= 1e6d= 1e6e= 1e6f= 1e6g= 1e6h= 1e6i= 1e6j= 1e6k=
	1e6l= 1e6m= 1e6n= 1e6o<1e5g 1e6p<14pc 1e6q-1e6r! 1e6s<1e55 1e6t-1e6u! 1e6v-1e6w<14ox 1e6x-1e73! 1e7k! 1e7l<17vh 1e7m<17vj 1e7n<1e50 1e7o<1e51
	1e7p-1e7q<1e6l 1e7r<1e4c 1e7s<1e4b 1e7t-1e7u<14px 1e7v-1e7w<14q3 1e7x-1e7y<14qb 1e7z-1e80<14qf 1e81-1e84<14qd 1e87-1e8c! 1e8d<1e5q 1e8e<1e5r 1e8f<1e5s
	1e8g<1e78 1e8h<14r4 1e8i-1e8j! 1e8k<1e6x 1e8l-1e8n! 1e8o<17wk 1e8p-1e8q<1e7l 1e8r<1e5c 1e8s<1e5b 1e8t-1e8u<14qx 1e8v! 1e8w<1e7u 1e8x-1e8y<1e7r
	1e8z<1e7q 1e90-1e91! 1e92<1e7d 1e93-1e94! 1e95<1e85 1e96-1e9c! 1e9d=18g+18r 1e9e! 1e9g-1e9i! 1e9j=18g+18u 1e9k! 1e9l=18g+18v 1e9m! 1e9n=18g+18w 1e9o!
	1e9p=18g+18x 1e9q! 1e9r=18g+18y 1e9s-1e9t<1d27 1e9u-1e9v<1d28 1e9w-1e9x<1d29 1e9y-1e9z<1d2a 1ea0-1ea1<1d2b 1ea2<1d2c 1ea3<1d2d 1ea4-1ea5<1d2e
	1ea6-1ea7<1d2f 1ea8<1d2g 1ea9<1d2h 1eaa-1eab<1d2i 1eac-1ead<1d2j 1eae<1d2k 1eaf<1d2l 1eag-1eah<1d2m 1eai<1d2n 1eaj<1d2o 1eak-1eal<1d2p 1eam<1d2q
	1ean<1d2r 1eao-1eap<1d2s 1eaq<1d2t 1ear<1d2u 1eas-1eat<1d2v 1eau<1d2w 1eav<1d2x 1eaw-1eax<1d2y 1eay-1eaz<1d2z 1eb0-1eb1<1d30 1eb2-1eb3<1d31
	1eb4-1eb5<1d32 1eb6<1d33 1eb7<1d34 1eb8-1eb9<1d35 1eba<1d36 1ebb<1d37 1ebc-1ebd<1d38 1ebe<1d39 1ebf<1d3a 1ebg-1ebh<1d3b 1ebi<1d3c 1ebj<1d3d
	1ebk-1ebl<1d3e 1ebm<1d3f 1ebn<1d3g 1ebo-1ebp<1d3h 1ebq<1d3i 1ebr<1d3j 1ebs-1ebt<1d3k 1ebu<1d3l 1ebv<1d3m 1ebw-1ebx<1d3n 1eby<1d3o 1ebz<1d3p 1ec0<1d3q
	1ec1<1d3k 1ec2<1d3l 1ec3<1d3m 1ec4-1ec5<1d3n 1ec6<1d3o 1ec7<1d3p 1ec8-1ec9<1d3q 1eca<1d3r 1ecb<1d3s 1ecc-1ecd<1d3t 1ece<1d3u 1ecf<1d3v 1ecg-1ech<1d3w
	1eci<1d3x 1ecj<1d3y 1eck-1ecl<1d3z 1ecm<1d40 1ecn<1d41 1eco-1ecp<1d42 1ecq<1d43 1ecr<1d44 1ecs-1ect<1d45 1ecu-1ecv<1d46 1ecw-1ecx<1d47 1ecy<1d48
	1ecz<1d49 1ed0<1d4a 1ed1=18k+17m 1ed2=18k+17m 1ed3=18k+17n 1ed4=18k+17n 1ed5=18k+17p 1ed6=18k+17p 1ed7=18k+17r 1ed8=18k+17r 1ed9-1eda! 1edb=
	1edc-1edd! 1ede<1ecg 1edf! 1edg<1ecg 1edh! 1edi-1edq<1ecg 1edr! 1eds-1ee1<1ecg 1ee2! 1ee3<1ecg 1ee4! 1ee5<1ecg 1ee6-1ee8! 1ee9-1eey<1ebk 1eez-1ef2!
	1ef3-1efv<1ecg 1efw! 1efx-1efy<1ecg 1efz-1eg0<168q 1eg1<1eer 1eg2-1eg3<14ye 1eg4<14yr 1eg5<14ru 1eg6<14s4 1eg7<14ue 1eg8<14ud 1eg9<14uc 1ega<14ub
	1egb<14ua 1egc<14sp 1egd<14so 1ege<14sn 1egf<14to 1egg<14s4 1egh<14un 1egi<14um 1egj<14ul 1egk<14uk 1egl-1egm<14uj 1egn<14ui 1ego<14uh 1egp<14ug
	1egq<14uf 1egr<14ue 1egs<14ud 1egt<14uc 1egu<14ub 1egv<14ua 1egw<14u9 1egx<14u8 1egy<14u6 1egz<14u5 1eh0<14u4 1eh1-1eh6<14u3 1eh7<14u1 1eh8<14tz
	1eh9<14tx 1eha<14tv 1ehb-1ehf<14tt 1ehg<14ts 1ehh<14tr 1ehi-1ehn<14tq 1eho<14tp 1ehp<14tm 1ehq-1ehr<14w5 1ehs= 1eht-1ehu<1b4x 1ehv<1b09 1ehw<1b4y
	1ehx-1ehy<1b09 1ehz-1ei1<1b50 1ei2-1ei7<1b0a 1ei8<1b4m 1ei9-1eib<1b57 1eic<1b4j 1eid-1eim<1b58 1ein-1eip! 1eiq-1eiv<1b35 1eiw-1eix! 1eiy-1ej3<1b37
	1ej4-1ej5! 1ej6-1ejb<1b39 1ejc-1ejd! 1eje-1ejg<1b3b 1ejh-1ejj! 1ejk-1ejl<1ef2 1ejm<1eeu 1ejn! 1ejo<1ef2 1ejp<1ef4 1ejq<183h 1ejr! 1ejs<178m
	1ejt-1ejw<17x5 1ejx<174d 1ejy<1737 1ejz-1ekf! 1eks! 1elj! 1em3! 1em6! 1emm-1emn! 1en2-1enz! 1erf-1erj! 1ern-1erq! 1et0-1et2! 1evj! 1evx-1evz!
	1ew1-1exb! 1eym-1f27! 1f31-1f33! 1f4h-1f4v! 1f5o-1f5r! 1f6s-1f70! 1f7v-1f7z! 1f97-1f9b! 1fa6! 1fb8-1fbb! 1fbq-1fcv! 1fcw-1fdz>14 1fha-1fhb! 1fhm-1fhr!
	1fhs-1fir>14 1fis-1fiv! 1fjw-1fjz! 1fl4-1flb! 1fms-1fn2! 1fn4-1fne>13 1fnf! 1fng-1fnu>13 1fnv! 1fnw-1fo2>13 1fo3! 1fo4-1fo5>13 1fo6! 1foi! 1foy! 1fp6!
	1fp9-1fpb! 1fqs-1fr3! 1fzr-1fzz! 1g0m-1g0v! 1g14-1g1r! 1g1t-1g1u<1fht 1g1v<1fvh 1g1w<1fjf 1g1x<1fle 1g1y! 1g1z<1fj8 1g20<i76 1g21<1fj8 1g22<1fja
	1g23-1g24<1flh 1g25<1a7w 1g26<1fli 1g27<1fld 1g28<1fjb 1g29<1fl9 1g2a<1flc 1g2b<1flf 1g2c<1fjt 1g2d<1fu6 1g2e<1fju 1g2f<1flc 1g2g<1fkk 1g2h-1g2i<1fjj
	1g2j<1flb 1g2k>16js 1g2l<iz3 1g2m<1flc 1g2n>16jq 1g2o<1fki 1g2p>16jp 1g2q<1fvu 1g2r-1g2s<1fl9 1g2t<1fzo 1g2u<1fl8 1g2v>16jl 1g2w-1g2x<1fl7 1g2y<1fl6
	1g2z<1fk3 1g30<1fk6 1g31<i86 1g32<1fk7 1g33<1fl3 1g34<17b3 1g35! 1g36<1fkz 1g37-1g38<1fki 1g39<1fkt 1g3a-1g3c<1fqu 1g3d>16j5 1g3e>16jo 1g3f<1flg
	1g3g-1g3h<1fl2 1g3i<1fkw 1g3j>16j0 1g3k-1g5b! 1g5i-1g5j! 1g5l! 1g6u! 1g6x-1g6z! 1g71-1g72! 1g7q! 1g9r-1g9y! 1ga8-1gbj! 1gc3! 1gc6-1gca! 1gd8-1gda!
	1ge2-1ge6! 1gey-1gfz! 1ghk-1ghn! 1gi8-1gi9! 1gjo! 1gjr-1gjv! 1gk4! 1gk8! 1gl2-1gl3! 1gl7-1gla! 1gll-1glr! 1gm1-1gm7! 1go0-1gov! 1gpz-1gq2! 1gqf-1gqn!
	1gs6-1gs8! 1gt2-1gt3! 1gtv-1gtz! 1guq-1guw! 1gv1-1gvc! 1gvk-1gxr! 1gzt-1h1b! 1h1c-1h2q>1s 1h2r-1h33! 1h4j-1h4p! 1h60-1h67! 1h6i-1h6n! 1h74-1h7p>w
	1h7q-1h7s! 1h8m-1h8t! 1h8w-1hen! 1hfj! 1hgq! 1hgu-1hgv! 1hgy-1hhd! 1hhk! 1hin! 1hk8-1hkf! 1hlm-1hm7! 1hmy-1hnz! 1hos-1hpb! 1hpz-1hq7! 1hse-1hsh!
	1hti-1htq! 1hvh! 1hvn-1hvz! 1hwp-1hwv! 1hx6-1hxb! 1hyt! 1hzc-1hzj! 1i0n-1i0v! 1i3k! 1i45-1i4f! 1i4y! 1i6a-1i7z! 1i87! 1i89! 1i8e! 1i8u! 1i96-1i9b!
	1iaz-1ib3! 1ibe-1ibj! 1ibo! 1ibx-1iby! 1ic1-1ic2! 1icp! 1icx! 1id0! 1id6! 1idh-1idi! 1idl-1idm! 1idq-1idr! 1idt-1idy! 1ie0-1ie4! 1iec-1ied! 1iel-1ien!
	1iet-1if3! 1ife! 1ifg-1ifh! 1ifj! 1igm! 1igx! 1igz-1ih0! 1ih2! 1ih7! 1ihi! 1ihl-1ihs! 1ihv-1iin! 1il8! 1ile-1im7! 1io8-1iof! 1ioq-1itb! 1iuu-1iuv!
	1ivy-1iwv! 1iyt-1iz3! 1ize-1izj! 1izx-1j0f! 1j22-1j27! 1j2i-1j2n! 1j38-1j3z! 1j4r-1j4s! 1j58-1j5b! 1j5z-1jb3! 1jcs-1jfj! 1jfk-1jgf>w 1jhv-1ji6!
	1jif-1jig! 1jii-1jij! 1jis! 1jiv! 1jjq! 1jjt-1jju! 1jk7-1jkf! 1jkq-1jmn! 1jmw-1jmx! 1jo8-1jo9! 1jol-1jpb! 1jrc-1jrj! 1jtv-1ju7! 1jw9-1jwf! 1jwr-1jz3!
	1jzc-1k1r! 1k2q-1k33! 1k3e-1k3j! 1k3t! 1k53! 1k5i-1k5r! 1k6l-1k6n! 1k7k-1k7l! 1k88! 1k8n-1kan! 1kav! 1kay! 1kc7-1kc9! 1kcb! 1kce! 1kco-1kcv!
	1kd6-1kdb! 1kdi! 1kdl! 1ken! 1keq! 1kex-1kf3! 1kfe-1kfj! 1kgs-1kgv! 1kh6-1khb! 1khe-1knz! 1kop-1kov! 1kpd! 1kqj-1kql! 1krf-1ktr! 1ktt-1ku7! 1kvm-1kvy!
	1llm-1lof! 1lxg-1lxr! 1m6f-1nyn! 1o1f-1o1r! 1ovk-1ovz! 1owm-1owv! 1rzv-1rzz! 1sg7-1xq7! 1xru-1z3z! 1zjt-1zjz! 1zkv! 1zl6-1zl9! 1znj! 1znu-1znz!
	1zou-1zov! 1zp2-1zpb! 1zra-1zrj! 1zru! 1zs2! 1zso-1zss! 1ztc-205b! 206y-20cf! 20cg-20db>w 20ez-20f3! 20f4-20fs>r 20ft-20fu! 20gk-20hr! 20jv-20jy!
	20lk-20lq! 20m8-20nz! 20o5-20of! 20on-20ov! 26e3-26f2! 26g1-26in! 26lv-26m7! 27bm-27bz! 27df-2dbj! 2dbo! 2dbw! 2dbz! 2dk3=9jn+9k8 2dk4=9mw+9m5
	2dk5=9mw+9mu 2dk6=9ns+9nu 2dk9-2dkh! 2dkj-2dlb! 2dlf-2dlg! 2dli-2dlv! 2dm1-2dm7! 2dx8-2fpb! 2fsb-2fsf! 2fst-2fsv! 2ft5-2ftb! 2ftm-2ftn! 2fts= 2ftt=
	2ftu= 2ftv= 2ftw-2iv3! 2j12-2j1r<2iyd 2j1s-2j21<2j0g 2j25-2j27! 2jec-2jeh! 2jf5! 2jf9-2jfg! 2jge-2jgf! 2jhq-2jhr! 2jif-2jin! 2jlw-2jnj! 2jue-2jun!
	2jxa=2jx3+2jxh 2jxb=2jx4+2jxh 2jxc=2jx4+2jxh+2jxq 2jxd=2jx4+2jxh+2jxr 2jxe=2jx4+2jxh+2jxs 2jxf=2jx4+2jxh+2jxt 2jxg=2jx4+2jxh+2jxu 2jxv= 2jxw= 2jxx=
	2jxy= 2jxz= 2jy0= 2jy1= 2jy2= 2jzv=2jzt+2jxh 2jzw=2jzu+2jxh 2jzx=2jzt+2jxh+2jxq 2jzy=2jzu+2jxh+2jxq 2jzz=2jzt+2jxh+2jxr 2k00=2jzu+2jxh+2jxr 2k3q-2k3z!
	2k5e-2k73! 2k7o-2k7z! 2k8k-2k8v! 2kbb-2kbj! 2kc9-2kfz! 2kg0-2kgp<2kdb 2kgq-2khf<2ke1 2khg-2ki5<2ker 2ki6-2kic<2kfh 2kid! 2kie-2kiv<2kfh 2kiw-2kjl<2kg7
	2kjm-2kkb<2kgx 2kkc<2khn 2kkd! 2kke-2kkf<2khn 2kkg-2kkh! 2kki<2khn 2kkj-2kkk! 2kkl-2kkm<2khn 2kkn-2kko! 2kkp-2kks<2khn 2kkt! 2kku-2kl1<2khn
	2kl2-2kl5<2kid 2kl6! 2kl7<2kid 2kl8! 2kl9-2klf<2kid 2klg! 2klh-2klr<2kid 2kls-2kmh<2kj3 2kmi-2kn7<2kjt 2kn8-2kn9<2kkj 2kna! 2knb-2kne<2kkj 2knf-2kng!
	2knh-2kno<2kkj 2knp! 2knq-2knw<2kkj 2knx! 2kny-2kon<2kl9 2koo-2kop<2klz 2koq! 2kor-2kou<2klz 2kov! 2kow-2kp0<2klz 2kp1! 2kp2<2klz 2kp3-2kp5!
	2kp6-2kpc<2klz 2kpd! 2kpe-2kq3<2kmp 2kq4-2kqt<2knf 2kqu-2krj<2ko5 2krk-2ks9<2kov 2ksa-2ksz<2kpl 2kt0-2ktp<2kqb 2ktq-2kuf<2kr1 2kug-2kv5<2krr
	2kv6-2kvv<2ksh 2kvw-2kwl<2kt7 2kwm-2kxb<2ktx 2kxc-2ky1<2kun 2ky2-2kyr<2kvd 2kys<2kqb 2kyt<2kj2 2kyu=37+37 2kyv! 2kyw-2kzc<2k8n 2kzd<2k8x
	2kze-2kzk<2k8n 2kzl<2e9m 2kzm-2l02<2k9d 2l03<2k9c 2l04-2l0a<2k9d 2l0b<2eah 2l0c<2k9z 2l0d<2k9x 2l0e<2k9w 2l0f<2k9l 2l0g<2k9r 2l0h<2k9t 2l0i-2l0y<2ka9
	2l0z<2kaj 2l10-2l16<2ka9 2l17<2eb8 2l18-2l1o<2kaz 2l1p<2kay 2l1q-2l1w<2kaz 2l1x<2ec3 2l1y<2kbl 2l1z<2kbj 2l20<2kbi 2l21<2kb7 2l22<2kbd 2l23<2kbf
	2l24-2l2k<2kbv 2l2l<2kc5 2l2m-2l2s<2kbv 2l2t<2ecu 2l2u-2l3a<2kcl 2l3b<2kck 2l3c-2l3i<2kcl 2l3j<2edp 2l3k<2kd7 2l3l<2kd5 2l3m<2kd4 2l3n<2kct 2l3o<2kcz
	2l3p<2kd1 2l3q-2l46<2kdh 2l47<2kdr 2l48-2l4e<2kdh 2l4f<2eeg 2l4g-2l4w<2ke7 2l4x<2ke6 2l4y-2l54<2ke7 2l55<2efb 2l56<2ket 2l57<2ker 2l58<2keq 2l59<2kef
	2l5a<2kel 2l5b<2ken 2l5c-2l5s<2kf3 2l5t<2kfd 2l5u-2l60<2kf3 2l61<2eg2 2l62-2l6i<2kft 2l6j<2kfs 2l6k-2l6q<2kft 2l6r<2egx 2l6s<2kgf 2l6t<2kgd 2l6u<2kgc
	2l6v<2kg1 2l6w<2kg7 2l6x<2kg9 2l6y<2kfh 2l6z<2kfi 2l70-2l71! 2l72-2l7b<2l5q 2l7c-2l7l<2l60 2l7m-2l7v<2l6a 2l7w-2l85<2l6k 2l86-2l8f<2l6u 2lqk-2lqy!
	2lr4! 2lrk-2ltr! 2lul-2mm7! 2mo0>1 2mo8>1 2moa>1 2mod>1 2moh>1 2mp4-2mpa~ 2mpe-2mpq~ 2mpu-2mq7! 2mqd=37+37 2mqf-2mrw! 2mrx-2mrz<3a 2ms0<2mb1 2ms1<2h15
	2ms2<2mhe 2ms3<2mki 2ms4<2men 2ms5<2mj7 2ms6<2mgs 2ms7<3r 2ms8<4a 2ms9<2mc0 2msa<2gyj 2msb<4c 2msc<2mgu 2msd<2map 2mse-2msf<2mcm 2msg<51 2msh<5k
	2msi<2mak 2msj<2gy3 2msk<54 2msl<5l 2msm<2mab 2msn<2gy5 2mso<2h2b 2msp<2h2h 2msq<2h2b 2msr<2mb0 2mss<2mav 2mst-2msu<2m9r 2msv<2mdq 2msw-2msy<2md8
	2msz-2mt0<2m23 2mt1<2gz8 2mt2<1ppd 2mt3<2gz4 2mt4<2gz2 2mt5<2gyz 2mt6<2mia 2mt7<2mhu 2mt8<2mhj 2mt9<2mal 2mta<2mhd 2mtb<6u 2mtj! 2mu1-2mu2! 2mua!
	2mud! 2muj-2mun! 2muo-2muw<2m0w 2mux-2muz<2m0v 2mv0-2mva<2m0u 2mvb<2m0s 2mvc-2mvd<2m0r 2mve<1pz5 2mvf<2lwy 2mvg<2m0m 2mvh<2m0l 2mvi<2lwl 2mvj<2ly8
	2mvk<2lxd 2mvl-2mvt<2m1t 2mvu-2mvv<2m1s 2mvw-2mvx<2m1q 2mvy<2m1p 2mvz-2mw4<2m1o 2mw5-2mw6<2m1n 2mw7<2lzq 2mw8<2m1e 2mw9<2m1g 2mwa<2m17 2mwb<2lz4
	2mwc<1q1n 2mwd<2lz0 2mwe-2mxa! 2mxc-2n0f! 2n1p-2n1r! 2n26-2n27! 2n2i-2n2l! 2n2o-2nbj! 2ncf-2ncv! 2nei-2nem! 2neo-2nrj! 2nsq-2nyn! 2nzv-2nzy!
	2o00-2o5b! 2o67! 2o6u-2o71! 2o74-2odb! 2odj! 2odo! 2odr! 2oe7! 2ojp-2ojq! 2ok7-2olb! 2olc-2om9>y 2ong-2onj! 2onu-2onx! 2oo0-2p9s! 2pbp-2pds!
	2pfi-2pkv! 2pkw-2pkx<2od5 2pky<2od2 2pkz<2od0 2pl0! 2pl1<2ocd 2pl2<2od0 2pl3<2od6 2pl4<2ocx 2pl5<2ocf 2pl6-2pl9<2ocn 2pla<2od7 2plb<2od2 2plc<2ocv
	2pld<2od8 2ple<2ocw 2plf<2ode 2plg<2odc 2plh-2pli<2odn 2plj<2odl 2plk<2odk 2pll<2odf 2plm<2ode 2pln<2odd 2plo<2oby 2plp<2o9v 2plq<2oal 2plr<2oc0 2pls!
	2plt<2oe1 2plu<2ody 2plv! 2plw<2od9 2plx-2ply! 2plz<2oe2 2pm0! 2pm1<2odb 2pm2-2pm5<2odj 2pm6<2oe3 2pm7<2ody 2pm8<2odr 2pm9<2oe4 2pma<2ods 2pmb!
	2pmc<2oe8 2pmd-2pme<2oej 2pmf<2oeh 2pmg! 2pmh<2oeb 2pmi! 2pmj<2oe9 2pmk-2pmp! 2pmq<2oeu 2pmr-2pmu! 2pmv<2oey 2pmw! 2pmx<2oe7 2pmy! 2pmz<2oef 2pn0!
	2pn1<2oef 2pn2<2oez 2pn3<2oeu 2pn4! 2pn5<2of0 2pn6<2oeo 2pn7! 2pn8<2of4 2pn9-2pna! 2pnb<2ofd 2pnc! 2pnd<2of7 2pne! 2pnf<2of5 2png! 2pnh<2obn 2pni!
	2pnj<2ods 2pnk! 2pnl<2oft 2pnm<2ofq 2pnn! 2pno<2of1 2pnp-2pnq! 2pnr<2ofu 2pns<2ofl 2pnt<2of3 2pnu<2ofb 2pnv! 2pnw-2pnx<2ofb 2pny<2ofv 2pnz<2ofq
	2po0<2ofj 2po1<2ofw 2po2<2ofk 2po3! 2po4<2og0 2po5-2po6<2ogb 2po7<2og9 2po8! 2po9<2og3 2poa<2og2 2pob<2og1 2poc<2oem 2pod! 2poe<2od9 2pof!
	2pog-2poh<2ogp 2poi<2ogm 2poj<2ogk 2pok-2pol<2ofx 2pom<2ogk 2pon<2ogq 2poo<2ogh 2pop<2ofz 2poq! 2por-2pot<2og7 2pou<2ogr 2pov<2ogm 2pow<2ogf 2pox<2ogs
	2poy<2ogg 2poz<2ogy 2pp0<2ogw 2pp1-2pp2<2oh7 2pp3<2oh5 2pp4<2oh4 2pp5<2ogz 2pp6<2ogy 2pp7<2ogx 2pp8-2ppc! 2ppd<2ohl 2ppe<2ohi 2ppf<2ohg 2ppg!
	2pph<2ogt 2ppi<2ohg 2ppj<2ohm 2ppk<2ohd 2ppl<2ogv 2ppm! 2ppn-2ppp<2oh3 2ppq<2ohn 2ppr<2ohi 2pps<2ohb 2ppt<2oho 2ppu<2ohc 2ppv<2ohu 2ppw<2ohs
	2ppx-2ppy<2oi3 2ppz<2oi1 2pq0<2oi0 2pq1<2ohv 2pq2<2ohu 2pq3<2oht 2pq4-2prj! 2prm-2pz3! 2q0c-2q0f! 2q38-2q3j! 2q3z-2q40! 2q4g! 2q4w! 2q5y-2q68!
	2q69=1c+18 2q6a=1d+18 2q6b=1e+18 2q6c=1f+18 2q6d=1g+18 2q6e=1h+18 2q6f=1i+18 2q6g=1j+18 2q6h=1k+18 2q6i=1l+18 2q6o=14+2p+15 2q6p=14+2q+15
	2q6q=14+2r+15 2q6r=14+2s+15 2q6s=14+2t+15 2q6t=14+2u+15 2q6u=14+2v+15 2q6v=14+2w+15 2q6w=14+2x+15 2q6x=14+2y+15 2q6y=14+2z+15 2q6z=14+30+15
	2q70=14+31+15 2q71=14+32+15 2q72=14+33+15 2q73=14+34+15 2q74=14+35+15 2q75=14+36+15 2q76=14+37+15 2q77=14+38+15 2q78=14+39+15 2q79=14+3a+15
	2q7a=14+3b+15 2q7b=14+3c+15 2q7c=14+3d+15 2q7d=14+3e+15 2q7e=9hw+37+9hx 2q7f<2q4o 2q7g<2q4a 2q7h=2r+2s 2q7i=3b+3e 2q7k-2q89<2q4v 2q8a=2w+3a 2q8b=31+3a
	2q8c=37+2s 2q8d=37+37 2q8e=34+34+3a 2q8f=3b+2r 2q96=31+2r 2q97=31+2s 2q98=31+36 2qa8=2s+2y 2qb3-2qcl! 2qdc=9kr+9jf 2qdd=9mb+9mb 2qde<2gr1 2qdf-2qdr!
	2qds<26yt 2qdt<28ca 2qdu<29ty 2qdv<2gr0 2qdw<2avc 2qdx<28sb 2qdy<1z5f 2qdz<28ry 2qe0<2aus 2qe1<267t 2qe2<241l 2qe3<26bm 2qe4<2a4v 2qe5<27ip 2qe6<2aa9
	2qe7<26b3 2qe8<2a6b 2qe9<21nj 2qea<239f 2qeb<1ym2 2qec<28tw 2qed<29rg 2qee<24gi 2qef<26xe 2qeg<26s3 2qeh<2azt 2qei<2azl 2qej<1xwh 2qek<27uu 2qel<2ayo
	2qem<29tn 2qen<26ug 2qeo<1ygw 2qep<26zi 2qeq<22ep 2qer<227t 2qes<29t8 2qet<24l1 2qeu<2625 2qev<2627 2qew<239h 2qex<2a4n 2qey<29hg 2qez<1xpq 2qf0-2qf3!
	2qf4=9hw+kdo+9hx 2qf5=9hw+fex+9hx 2qf6=9hw+fik+9hx 2qf7=9hw+i2x+9hx 2qf8=9hw+m9l+9hx 2qf9=9hw+jf7+9hx 2qfa=9hw+nh3+9hx 2qfb=9hw+gd9+9hx
	2qfc=9hw+k0n+9hx 2qfd-2qfj! 2qfk<27jt 2qfl<29uq 2qfm-2qfz! 2qg6-2qkf! 2rbu-2rbv! 2rcd-2rcf! 2rct-2rcv! 2rj0-2rj3! 2rjg-2rjj! 2rkc-2rkf! 2rm0-2rm7!
	2rmi-2rmn! 2rns-2rnz! 2rou-2rov! 2rp8-2rpb! 2rpe-2rpr! 2rq1-2rr3! 2s0o-2s0v! 2s1a-2s1b! 2s1p-2s1r! 2s3r! 2s3t-2s3v! 2s4e! 2s4s-2s4u! 2s57-2s5b! 2s9f!
	2sc0-2sc9<2sao 2scb-2t4v! 3q3k-3q4f! 3ti7! 3xym-3xyn! 43q9-43qn! 447y-464f! 464g<3qo3 464h<3qo9 464i<3qo1 464j<1crl 464k<3qg4 464l<3qdz 464m<3qdn
	464n<3qbp 464o<3q8e 464p<3q7k 464q<3q5f 464r<3q64 464s<3vqm 464t<1brn 464u<3q2p 464v<3q2j 464w<3q24 464x<3q1m 464y<1bzq 464z<3vq2 4650<3q25 4651<3q14
	4652<1byj 4653<3q0w 4654<3q0k 4655<3qkt 4656<3q0e 4657<3q06 4658<k71 4659<3pyg 465a<3py3 465b<3vpc 465c<3pwl 465d<3pwb 465e<3pv4 465f<3pv0 465g<3vnz
	465h<3psu 465i<3pst 465j<3ps3 465k<3pri 465l-465m<3pr8 465n<3pqs 465o<3ppf 465p<3pp8 465q<3pp0 465r<3poc 465s<3po3 465t<3po2 465u<3po3 465v<3po4
	465w<1b0o 465x<3jyd 465y<3pm4 465z<3plk 4660<1as5 4661<3pla 4662<3pl5 4663<3pkl 4664<3pge 4665<3pj9 4666<3piu 4667<3phz 4668<3pge 4669<3pe3 466a<3pde
	466b<3pbk 466c<3pb5 466d<3pa9 466e<3paa 466f<3p9q 466g<3p99 466h<3p92 466i<3p8o 466j<3oz9 466k<3p6u 466l<3oza 466m<3p4t 466n<3p3v 466o<3pzd 466p<3omb
	466q<3ouc 466r<3otb 466s<3osn 466t<3owa 466u<3oro 466v<3orq 466w<3ooc 466x<18xh 466y<3omg 466z<3omc 4670<3oly 4671<3olf 4672<3ol8 4673<3ojh 4674<18l4
	4675<18jb 4676<3ofq 4677<3oeg 4678<3oe5 4679<3ogd 467a<3ocg 467b<3vcp 467c<3vcc 467d<3o81 467e<3o6k 467f<3o6l 467g<17z8 467h<3o2y 467i<3o2e 467j<3o20
	467k<3o1p 467l<17q1 467m<3o1f 467n<3o19 467o<3ndt 467p<3o0j 467q<3v91 467r<3nyv 467s<3nyi 467t<3nw9 467u<3nxp 467v<176f 467w<3nsp 467x<176f 467y<3nrk
	467z<3nro 4680<3nr8 4681-4682<3nog 4683<3v4k 4684<3nnr 4685<3nml 4686<3nm1 4687<3nku 4688<3v3a 4689<16h2 468a<3v2m 468b<3niz 468c<3nix 468d<3niv
	468e<3nic 468f<gsd 468g<3ngy 468h<165c 468i<165d 468j<3gk2 468k<3ng2 468l<3ng3 468m<3v0v 468n<1333 468o<try 468p<3nef 468q<3ne7 468r<3v08 468s<3ncy
	468t<3nbk 468u<3nbb 468v<3nae 468w<3n6n 468x<3uxz 468y<3uyu 468z<3n67 4690<15g0 4691<3n4u 4692<3n1a 4693<3n17 4694<3n16 4695<3n19 4696<3n00 4697<3mzh
	4698<3myi 4699<3myx 469a<3myn 469b<3mxd 469c<3mwu 469d<3mwr 469e<3mw2 469f<3mvs 469g<3mtz 469h<3mro 469i<3mqq 469j<3mnb 469k<14mk 469l<3mnw 469m<3mpq
	469n<3mmr 469o<3mm1 469p<3mjd 469q<14gd 469r<3mhp 469s<3mkb 469t<3ml4 469u<3us4 469v<3mfu 469w<3mfa 469x<3meg 469y<3mfj 469z<3uqj 46a0<3m9l 46a1<3m8t
	46a2<13nk 46a3<3m5k 46a4<3lxw 46a5<3m2s 46a6<3ulx 46a7<3m0u 46a8<3umg 46a9<3unh 46aa<3q68 46ab<3q66 46ac<3lxw 46ad<3m0p 46ae<3gvd 46af<3svy 46ag<3lxd
	46ah<3lxa 46ai<3lx5 46aj<3lvh 46ak<3lvt 46al<12xm 46am<3ul1 46an<3lr9 46ao<3luj 46ap<3lov 46aq<3lnh 46ar<12t2 46as<3lna 46at<3lqe 46au<3ljm 46av<3uiy
	46aw<3lie 46ax<3lfq 46ay<3lds 46az<3l8j 46b0<12dl 46b1<3l76 46b2<3ufq 46b3<3l5a 46b4<11zd 46b5<3l3x 46b6<3uec 46b7<3l35 46b8<3l1x 46b9-46ba<3l17
	46bb<11m2 46bc<17fx 46bd<11j3 46be<3kx8 46bf<116n 46bg<3ku5 46bh<3kts 46bi<3kwn 46bj<3krt 46bk<3kqq 46bl<3kp6 46bm<3kqp 46bn<3kpm 46bo<3kp8 46bp<3kow
	46bq<1148 46br<3kr7 46bs<3kk9 46bt<3kij 46bu<3u8n 46bv<3kg0 46bw<3kg5 46bx<10sc 46by<3klx 46bz<3kbl 46c0<10oi 46c1<10n7 46c2<3k98 46c3<3k62 46c4<3k6u
	46c5<3k6y 46c6<3u68 46c7<3k5p 46c8<3k4b 46c9<3k4i 46ca<3k31 46cb<1c6u 46cc<3jyv 46cd<103e 46ce<3jwi 46cf<zuc 46cg<3jso 46ch<3jsc 46ci<3jrm 46cj<zdn
	46ck<3jqc 46cl<3jps 46cm<z5d 46cn<yz7 46co<3jji 46cp<3jj2 46cq<3tz2 46cr<3jie 46cs<3tys 46ct<3tyt 46cu<3jdz 46cv<3jdf 46cw<3jcv 46cx<3jcc 46cy<3jag
	46cz<3tw8 46d0<3j80 46d1<y67 46d2<3j7c 46d3<y3p 46d4<3j60 46d5<16l6 46d6<3j1m 46d7<xi2 46d8<xhg 46d9<xdl 46da<3tqa 46db<3tpz 46dc<3ivg 46dd<x8u
	46de<x8w 46df<x7u 46dg<x75 46dh-46di<3iuf 46dj<3iug 46dk<3ita 46dl<3tow 46dm<3irj 46dn<3tol 46do<3tme 46dp<wmo 46dq<3im8 46dr<3ikj 46ds<3iis 46dt<3tke
	46du<w8c 46dv<3if1 46dw<w56 46dx<w40 46dy<3idj 46dz<3ib0 46e0<3tih 46e1<3i8p 46e2<3i8g 46e3<3i8c 46e4<vkw 46e5<vcm 46e6<vcn 46e7<3i41 46e8<3tcu
	46e9<v5i 46ea<3hy4 46eb<3hy2 46ec<3tbx 46ed<uzp 46ee<3hqs 46ef<3t8n 46eg<3hq8 46eh<3hqe 46ei<3hpm 46ej<ued 46ek<3hmx 46el<3t64 46em<3hk7 46en<3hil
	46eo<3hgr 46ep<3t4t 46eq<tvu 46er<tv0 46es<3t3v 46et<tr0 46eu<3h8c 46ev<to9 46ew<3h7n 46ex<3h4v 46ey<3h4l 46ez<tcx 46f0<tax 46f1<3h25 46f2<t7a
	46f3<3h1r 46f4<134x 46f5<3t0s 46f6<3h00 46f7<3gxs 46f8<3szd 46f9<3gw7 46fa<3oi9 46fb<stc 46fc<ssz 46fd<133q 46fe<133i 46ff<3gqy 46fg<3gqw 46fh<3e27
	46fi<3swz 46fj<3gn2 46fk<3gn9 46fl<3gms 46fm<3q3j 46fn<3gma 46fo<3gm9 46fp<3gm0 46fq<3gkw 46fr<s4b 46fs<3gkz 46ft<3gjg 46fu<3ghj 46fv<3gfi 46fw<3gjd
	46fx<3gf4 46fy<3gdz 46fz<3gaw 46g0<3gi5 46g1<3gev 46g2<3geu 46g3<3gef 46g4<rxq 46g5<rp6 46g6<rtd 46g7<3ssc 46g8<3g6v 46g9<3g6u 46ga<3g5w 46gb<qg1
	46gc<3g3s 46gd<rcx 46ge<3sr5 46gf<3sr2 46gg<r9b 46gh<r1b 46gi<3sqv 46gj<3fxf 46gk<3fx4 46gl<3fwu 46gm<3fwt 46gn<3fv2 46go<3fw0 46gp<3fsb 46gq<3ftk
	46gr<3fpe 46gs<3fro 46gt<3fpu 46gu<3fp4 46gv<3so8 46gw<3fmn 46gx<3fls 46gy<3snd 46gz<3fj7 46h0<3fj5 46h1<py6 46h2<3ffz 46h3<3fft 46h4<3slv 46h5<3ff3
	46h6<3w27 46h7<pi5 46h8<pd2 46h9<3si7 46ha<3shz 46hb<3f3j 46hc<3f1f 46hd<3ex3 46he<3erh 46hf<oq3 46hg<3ep5 46hh<3eok 46hi<3em3 46hj<3ejk 46hk<o89
	46hl<1brp 46hm<3ehb 46hn<3ehr 46ho<3egc 46hp<1blr 46hq<3ea2 46hr<3e7b 46hs<mxa 46ht<mwk 46hu<3dxq 46hv<3dv6 46hw<3dub 46hx<mnr 46hy<3du3 46hz<3dm7
	46i0-46i1<3dht 46i2<3dke 46i3<3d9u 46i4<3d93 46i5<lpv 46i6<3cyr 46i7<3ryy 46i8<3cxl 46i9<lfe 46ia<3rws 46ib<3cq8 46ic<3o02 46id<3cnm 46ie<koh 46if<kil
	46ig<3rt6 46ih<3rsz 46ii<3cii 46ij<k4x 46ik<3rre 46il<k13 46im<3chf 46in<3chg 46io<3cgn 46ip<jt7 46iq<3cbk 46ir<3ro0 46is<3c9n 46it<3c66 46iu<3c5g
	46iv<3c3t 46iw<3rju 46ix<iqh 46iy<3bw8 46iz<3bnv 46j0<3bin 46j1<3rcv 46j2<3rc1 46j3<3bfs 46j4<hmq 46j5<3rbt 46j6<hl9 46j7<hdx 46j8<hab 46j9<3b6i
	46ja<3r9c 46jb<3b4u 46jc<3b4q 46jd<3b4k 46je<3b4b 46jf<3b45 46jg<3b35 46jh<gm5 46ji-47pb! 4bij-4bin! 4i2i-5csf! 5lj4-jo5b! jo5c= jo5d= jo5e= jo5f=
	jo5g= jo5h= jo5i= jo5j= jo5k= jo5l= jo5m= jo5n= jo5o= jo5p= jo5q= jo5r= jo5s= jo5t= jo5u= jo5v= jo5w= jo5x= jo5y= jo5z= jo60= jo61= jo62= jo63= jo64=
	jo65= jo66= jo67= jo68= jo69= jo6a= jo6b= jo6c= jo6d= jo6e= jo6f= jo6g= jo6h= jo6i= jo6j= jo6k= jo6l= jo6m= jo6n= jo6o= jo6p= jo6q= jo6r= jo6s= jo6t=
	jo6u= jo6v= jo6w= jo6x= jo6y= jo6z= jo70= jo71= jo72= jo73= jo74= jo75= jo76= jo77= jo78= jo79= jo7a= jo7b= jo7c= jo7d= jo7e= jo7f= jo7g= jo7h= jo7i=
	jo7j= jo7k= jo7l= jo7m= jo7n= jo7o= jo7p= jo7q= jo7r= jo7s= jo7t= jo7u= jo7v= jo7w= jo7x= jo7y= jo7z= jo80= jo81= jo82= jo83= jo84= jo85= jo86= jo87=
	jo88= jo89= jo8a= jo8b= jo8c= jo8d= jo8e= jo8f= jo8g= jo8h= jo8i= jo8j= jo8k= jo8l= jo8m= jo8n= jo8o= jo8p= jo8q= jo8r= jo8s= jo8t= jo8u= jo8v= jo8w=
	jo8x= jo8y= jo8z= jo90= jo91= jo92= jo93= jo94= jo95= jo96= jo97= jo98= jo99= jo9a= jo9b= jo9c= jo9d= jo9e= jo9f= jo9g= jo9h= jo9i= jo9j= jo9k= jo9l=
	jo9m= jo9n= jo9o= jo9p= jo9q= jo9r= jo9s= jo9t= jo9u= jo9v= jo9w= jo9x= jo9y= jo9z= joa0= joa1= joa2= joa3= joa4= joa5= joa6= joa7= joa8= joa9= joaa=
	joab= joac= joad= joae= joaf= joag= joah= joai= joaj= joak= joal= joam= joan= joao= joap= joaq= joar= joas= joat= joau= joav= joaw= joax= joay= joaz=
	job0= job1= job2= job3= job4= job5= job6= job7= job8= job9= joba= jobb= jobc= jobd= jobe= jobf= jobg= jobh= jobi= jobj= jobk= jobl= jobm= jobn= jobo=
	jobp= jobq= jobr= jobs= jobt= jobu= jobv= jobw= jobx= joby= jobz= joc0-nvnj!
`;
// Kinds of characters. r: written from right to left. a: Arabic digits. e: European digits. n: marks without a width. o: any
// other that is not written from left to right. m: marks. v: viramas. j and k: join with the next or the one before. t: do
// not stop others from joining.
const idna_kinds = {
	__proto__: null,
	r: `
		14u 14w 14z 152 15c-162 167-16c 16w 16z 171 17f 17h-18q 19p-19r 19t-19w 1a1-1cl 1d1-1d2 1da-1db 1dm-1e5 1e8 1ea-1f3 1fx-1id 1ip 1j4-1ka 1kk-1kl 1kq
		1ku-1lh 1lm 1lw 1m0 1m8-1mm 1mo-1nc 1ni 1nk-1nu 1o0-1ov 1pc-1qh 1dpu-1dqa 1e9f 1g5c-1g5h 1g5k 1g5m-1g6t 1g6v-1g6w 1g70 1g73-1g7p 1g7r-1g9q 1g9z-1ga7
		1gbk-1gc2 1gc4-1gc5 1gcb-1gd7 1gdc-1ge1 1ge7-1gex 1gg0-1ghj 1gho-1gi7 1gia-1gjk 1gk0-1gk3 1gk5-1gk7 1gk9-1gl1 1glc-1glk 1gls-1gm0 1gm8-1gnz 1gow-1gpw
		1gq3-1gqe 1gqo-1gs5 1gsg-1gt1 1gt4-1gtu 1gu0-1gup 1gux-1gv0 1gvd-1gvj 1gxs-1gzs 1h34-1h4i 1h4q-1h5v 1h6y-1h73 1h7z-1h8l 1h8u-1h8v 1hfk-1hgp 1hgt
		1hgw-1hgx 1hhe-1hhj 1hhl-1hhm 1hi1-1him 1hj4-1hk7 1hkg-1hl1 1hld-1hll 1hm8-1hmp 1hmu-1hmx 1ho0-1hor 1hpc-1hpy 2oe8-2ojo 2ojr-2ojz 2oma-2on7 2onf
		2onk-2ont 2ony-2onz 2p9t-2pbo 2pdt-2pfh
	`,
	a: `
		19c-19l 19n-19o 1h68-1h6h 1h6o-1h6x 1heo-1hfi
	`,
	e: `
		1c-1l 1dc-1dl 1f4x-1f5n
	`,
	n: `
		lc-n3 n6 na-ni nk-of w3-w9 13l-14t 14v 14x-14y 150-151 153-155 174-17e 18r-19b 19s 1cm-1cs 1cv-1d0 1d3-1d4 1d6-1d9 1e9 1f4-1fu 1ie-1io 1kb-1kj 1kt
		1li-1ll 1ln-1lv 1lx-1lz 1m1-1m5 1nd-1nf 1p3-1pb 1qi-1r5 1r7-1s2 1tm 1to 1tt-1u0 1u5 1u9-1uf 1uq-1ur 1vl 1x8 1xd-1xg 1xp 1ya-1yb 1z2 1z5-1z6 20s
		20x-20y 213-214 217-219 21d 228-229 22d 22p-22q 24c 24h-24l 24n-24o 24t 25e-25f 262-267 269 27w 27z 281-284 28d 28j-28m 28y-28z 29u 2bk 2bx 2dc 2dg
		2f0 2f2-2f4 2fa-2fc 2fe-2fh 2fp-2fq 2g2-2g3 2gx 2ik 2j0-2j1 2jm-2jn 2kg-2kh 2m3-2m4 2m9-2mc 2ml 2n6-2n7 2o1 2q2 2qa-2qc 2qe 2sx 2t0-2t6 2tj-2tq 2wh
		2wk-2ws 2x4-2xa 2zc-2zd 305 307 309 31t-31u 31w 322-326 328 32a-32c 32e-32f 32l-32q 32s-32v 32x-330 332-335 337-33a 33c-33f 33h-33s 33u-33w 346
		371-374 376-37b 37d-37e 37h-37i 388-389 38e-38g 38x-390 39e 39h-39i 39p 3a5 3tp-3tr 4k2-4k4 4ky-4kz 4lu-4lv 4mq-4mr 4on-4ot 4p2 4p5-4pf 4pp 4ud-4ue
		4vd 4yo-4yq 4yv-4yw 4z6 4zd-4zf 55j-55k 55n 57a 57c-57i 57k 57m 57p-57w 583-58c 58f 59s-5bk 5c0-5c3 5dg 5di-5dl 5ez-5f7 5fk-5fl 5gi-5gl 5go-5gp
		5gr-5gt 5ie 5ig-5ih 5il 5in-5ip 5kc-5kj 5km-5kn 5ow-5oy 5p0-5pc 5pe-5pk 5pp 5pw 5q0-5q1 5vk-5xb 6hc-6i8 8vj-8vl 8zj 928-933 9ii-9il 9ll-9lm wvj-wvm
		wvo-wvx wwu-wwv wz4-wz5 x6q x6u x6z x7p-x7q x7w xc4-xc5 xcw-xdd xdr xeu-xf1 xfr-xg1 xhc-xhe xir xiu-xix xj0-xj1 xk5 xm1-xm6 xm9-xma xmd-xme xmr xn0
		xoc xps xpu-xpw xpz-xq0 xq6-xq7 xq9 xrg-xrh xrq xyd xyg xyl 1dlq 1e74-1e7j 1eyl 1f4w 1f92-1f96 1gjl-1gjn 1gjp-1gjq 1gjw-1gjz 1gl4-1gl6 1glb 1gpx-1gpy
		1h5w-1h5z 1h7t-1h7x 1hgr-1hgs 1hhn-1hhr 1hio-1hj3 1hl2-1hlc 1hmq-1hmt 1hq9 1hrs-1hs6 1htc 1htf-1htg 1htr-1htt 1hv7-1hva 1hvd-1hve 1hvm 1hxc-1hxe
		1hyf-1hyj 1hyl-1hys 1i0j 1i0w-1i0x 1i2e-1i2m 1i2x-1i30 1i33 1i5r-1i5t 1i5w 1i5y-1i5z 1i66 1i69 1ian 1iar-1iay 1ibk-1ibl 1id7-1id8 1idc 1iee-1iek
		1ieo-1ies 1igr-1igw 1iha 1ihc 1ihe 1iht-1ihu 1ik8-1ikf 1iki-1ikk 1ikm 1ila 1inn-1ins 1inu 1inz-1io0 1io2-1io3 1iuq-1iut 1iv0-1iv1 1iv3-1iv4 1ivw-1ivx
		1iyb-1iyi 1iyl 1iyn-1iyo 1j1n 1j1p 1j1s-1j1x 1j1z 1j4t 1j4v 1j4y-1j51 1j53-1j57 1jcf-1jcn 1jcp-1jcq 1jjv-1jjw 1jjy 1jk3 1jo4-1jo7 1joa-1job 1jog
		1jpd-1jpi 1jpl-1jpm 1jqr-1jqw 1jqz-1jr2 1jrb 1jrl-1jrq 1jrt-1jrv 1jt6-1jti 1jtk-1jtl 1jz4 1jz6-1jz8 1jza 1k4w-1k52 1k54-1k59 1k7m-1k87 1k8a-1k8g
		1k8i-1k8j 1k8l-1k8m 1kc1-1kc6 1kca 1kcc-1kcd 1kcf-1kcl 1kcn 1keo-1kep 1ket 1kev 1khc 1koj-1kok 1kow-1kox 1kqe-1kqi 1kqo 1kqq 1kre 1ow0 1ow7-1owl
		1xr2-1xrd 1xrh-1xrj 1zow-1zp0 1zqo-1zqu 20jz 20lr-20lu 20o4 2ftp-2ftq 2jgg-2jhp 2jhs-2jie 2jvr-2jvs 2jxj-2jxl 2jy3-2jya 2jyd-2jyj 2jze-2jzh 2k3m-2k3o
		2k4b-2k4c 2lmo-2lo6 2lob-2lpo 2lpx 2lqc 2lqz-2lr3 2lr5-2lrj 2mtc-2mti 2mtk-2mu0 2mu3-2mu9 2mub-2muc 2mue-2mui 2mxb 2n1s-2n1y 2nce 2ne4-2ne7 2nsc-2nsf
		2nzi-2nzj 2o6b 2o6e 2o6m-2o6n 2o6t 2ok0-2ok6 2on8-2one
	`,
	o: `
		x-y 10 12-19 1n 1p 2n-2o 3f 3h-3j 4h-4n 4p 4r-4s 4u 4w-4x 52-53 57 5b 5z 6v jd-je jm-jz k2-k7 ke-kf kl-kt kv-lb ol s6 13e 13h-13j 16u-16v 16x-16y 170
		172-173 19m 1cu 1d5 1km-1kp 1yq-1yr 1yz 25t 2cz-2d6 2go-2gu 2tb 30a-30d 3v4-3vd 3y8 4gr-4gs 4pn 4q8-4qh 4qo-4qy 4zk 4zo-4zp 53y-54v 6bw-6bx 6c0
		6c2-6c6 6c8-6cj 6cn 6cw-6cy 6d1 6d4-6d7 6d9 6db-6di 6dm-6dy 6e0-6e6 6fj 6g0-6g7 6g9-6h0 6is 6iw 6j8 6jb-6jc 6ji-6jj 6jn 6jp 6jr 6jt 6jy 6ka 6kh-6kk
		6kq-6kt 6mi-6mj 6mo-6qz 6r2 6r5-6y0 6y3-6yd 70b-710 712-755 75s-762 7aj-7mz 7n1-7wf 83k-8az 8b1-8dv 8dz-8gr 8gt-8kz 8l2-8ov 8v9-8ve 8vt-8vz 934-95p
		95s-95v 96o-97d 97f-97i 97k-99u 9hd 9hf-9hg 9hk-9i8 9io 9iv 9j1-9j3 9ls 9ob 9ts-9ut fcw-fen wi8-wjq wst-wsv wvn wvy-wvz wzk-x0h x3c x7s-x7v x88-x89
		x9w-x9z xuy-xuz 1dqb-1dqq 1e0u-1e1b 1e34-1e35 1e4o-1e4v 1e65-1e67 1e85-1e86 1erl 1etc-1evg 1evk-1evw 1ew0 1gdb 1gs9-1gsf 1h7y 1hhs-1hi0 1hsi-1ht1
		1izk-1izw 1kut-1kvl 20o2 2iv4-2j11 2j22-2j24 2j28-2jeb 2jei-2jf4 2jf6-2jf8 2jfh-2jgd 2k15-2k16 2k1s-2k3l 2k3p 2k8w-2kba 2lts-2luk 2nen 2prk-2prl
		2pz4-2q0b 2q0g-2q37 2q3k-2q3y 2q41-2q4f 2q4h-2q4v 2q4x-2q5x 2q6j-2q6n 2q7j 2q99-2q9b 2qb1 2qg0-2qg5 2qkg-2rbt 2rbw-2rcc 2rcg-2rcs 2rcw-2rix 2riz
		2rj4-2rjf 2rjk-2rkb 2rkg-2rlz 2rm8-2rmh 2rmo-2rnr 2ro0-2rot 2row-2rp7 2rpc-2rpd 2rps-2rq0 2rr4-2s0n 2s0w-2s19 2s1c-2s1o 2s1s-2s3q 2s3s 2s3w-2s4d
		2s4f-2s4r 2s4v-2s56 2s5c-2s9e 2s9g-2sbz 2sca
	`,
	m: `
		lc-n3 n6 na-ni nk-of w3-w9 13l-14t 14v 14x-14y 150-151 153 174-17e 18r-19b 19s 1cm-1cs 1cv-1d0 1d3-1d4 1d6-1d9 1e9 1f4-1fu 1ie-1io 1kb-1kj 1kt 1li-1ll
		1ln-1lv 1lx-1lz 1m1-1m5 1nd-1nf 1p3-1pb 1qi-1r5 1r7-1s3 1tm-1to 1tq-1u7 1u9-1uf 1uq-1ur 1vl-1vn 1x8 1xa-1xg 1xj-1xk 1xn-1xp 1xz 1ya-1yb 1z2 1z5-1z7
		20s 20u-20y 213-214 217-219 21d 228-229 22d 22p-22r 24c 24e-24l 24n-24p 24r-24t 25e-25f 262-267 269-26b 27w 27y-284 287-288 28b-28d 28l-28n 28y-28z
		29u 2bi-2bm 2bq-2bs 2bu-2bx 2c7 2dc-2dg 2f0 2f2-2f8 2fa-2fc 2fe-2fh 2fp-2fq 2g2-2g3 2gx-2gz 2ik 2im-2is 2iu-2iw 2iy-2j1 2j9-2ja 2jm-2jn 2k3 2kg-2kj
		2m3-2m4 2m6-2mc 2me-2mg 2mi-2ml 2mv 2n6-2n7 2o1-2o3 2q2 2q7-2qc 2qe 2qg-2qn 2r6-2r7 2sx 2t0-2t6 2tj-2tq 2wh 2wk-2ws 2x4-2xa 2zc-2zd 305 307 309
		30e-30f 31t-31u 31w 322-328 32a-32c 32e-32f 32l-32q 32s-32v 32x-330 332-335 337-33a 33c-33f 33h-33s 33u-33w 346 36z-37i 386-389 38e-38g 38i-38k
		38n-38t 38x-390 39e-39p 39r 3a2-3a5 3tp-3tr 4k2-4k5 4ky-4l0 4lu-4lv 4mq-4mr 4om-4pf 4pp 4ud-4ue 4vd 4yo-4yz 4z4-4zf 55j-55n 579-57i 57k-58c 58f
		59s-5b1 5b4-5bf 5c0-5c4 5dg-5dw 5ez-5f7 5fk-5fm 5gh-5gt 5ie-5ir 5k4-5kn 5ow-5oy 5p0-5pk 5pp 5pw 5pz-5q1 5vk-5xb 6hc-6i8 8vj-8vl 8zj 928-933 9ii-9in
		9ll-9lm wvj-wvm wvo-wvx wwu-wwv wz4-wz5 x6q x6u x6z x7n-x7r x7w xa8-xa9 xbo-xc5 xcw-xdd xdr xeu-xf1 xfr-xg3 xhc-xhf xir-xj4 xk5 xm1-xme xmr xn0-xn1
		xob-xod xps xpu-xpw xpz-xq0 xq6-xq7 xq9 xrf-xrj xrp-xrq xyb-xyi xyk-xyl 1dlq 1e74-1e7j 1eyl 1f4w 1f92-1f96 1gjl-1gjn 1gjp-1gjq 1gjw-1gjz 1gl4-1gl6
		1glb 1gpx-1gpy 1h5w-1h5z 1h7t-1h7x 1hgr-1hgs 1hiy-1hj3 1hl2-1hlc 1hmq-1hmt 1hq8-1hqa 1hrs-1hs6 1htc 1htf-1htg 1htr-1htu 1hv4-1hve 1hvm 1hxc-1hxe
		1hyf-1hys 1hz9-1hza 1i0j 1i0w-1i0y 1i2b-1i2o 1i2x-1i30 1i32-1i33 1i5o-1i5z 1i66 1i69 1ian-1iay 1ibk-1ibn 1id7-1id8 1ida-1idg 1idj-1idk 1idn-1idp 1idz
		1iea-1ieb 1iee-1iek 1ieo-1ies 1igo-1igw 1igy 1ih1 1ih3-1ih6 1ih8-1ihc 1ihe 1iht-1ihu 1ik5-1ikm 1ila 1ink-1io3 1iun-1iut 1iuw-1iv4 1ivw-1ivx 1iy8-1iyo
		1j1n-1j1z 1j4t-1j57 1jcc-1jcq 1jjk-1jjp 1jjr-1jjs 1jjv-1jjy 1jk0 1jk2-1jk3 1jo1-1jo7 1joa-1jog 1jok 1jpd-1jpm 1jqr-1jqx 1jqz-1jr2 1jrb 1jrl-1jrv
		1jt6-1jtl 1jz4-1jzb 1k4v-1k52 1k54-1k5b 1k7m-1k87 1k89-1k8m 1kc1-1kc6 1kca 1kcc-1kcd 1kcf-1kcl 1kcn 1kei-1kem 1keo-1kep 1ker-1kev 1koj-1kom 1kow-1kox
		1koz 1kqc-1kqi 1kqm-1kqq 1kre 1ow0 1ow7-1owl 1xr2-1xrj 1zow-1zp0 1zqo-1zqu 20jz 20k1-20lj 20lr-20lu 20o4 20og-20oh 2ftp-2ftq 2jgg-2jhp 2jhs-2jie
		2jxh-2jxl 2jxp-2jxu 2jy3-2jya 2jyd-2jyj 2jze-2jzh 2k3m-2k3o 2lmo-2lo6 2lob-2lpo 2lpx 2lqc 2lqz-2lr3 2lr5-2lrj 2mtc-2mti 2mtk-2mu0 2mu3-2mu9 2mub-2muc
		2mue-2mui 2mxb 2n1s-2n1y 2nce 2ne4-2ne7 2nsc-2nsf 2nzi-2nzj 2o6b 2o6e 2o6m-2o6n 2o6t 2ok0-2ok6 2on8-2one
	`,
	v: `
		1u5 1xp 219 24t 28d 2bx 2fh 2j1 2m3-2m4 2ml 2q2 2t6 2wq 32c 37d-37e 4k4-4k5 4l0 4pe 57k 5dw 5gq-5gr 5iq-5ir 8zj x6u x7w xc4 xg3 xj4 xrq xyl 1glb 1hs6
		1htc 1htr 1hvd 1hyr-1hys 1i2o 1i5x 1iay 1idp 1iha-1ihc 1iki 1io2 1iv3 1iyn 1j1y 1j57 1jcp 1jjx-1jjy 1jog 1jqs 1jrb 1jtl 1k5b 1kck-1kcl 1kev 1kqp-1kqq
		1xrj
	`,
	j: `
		17k 17q 17s 17u-17y 183-18f 18h-18n 18p-18q 19q-19r 1a1-1af 1ay-1bz 1c1-1c2 1cc 1ce 1cg-1ch 1dm-1do 1dr 1ea-1ec 1ei-1el 1en-1ev 1ex 1ez 1f1-1f2
		1fy-1g8 1gc-1gq 1gt-1gw 1gy 1h1-1h3 1h6-1hb 1je-1ka 1mp-1mt 1mw 1my-1n7 1n9 1nk 1nm-1np 1ns 1om 1op-1ot 1ov 1pc-1pl 1pr-1ps 1pv-1q0 1q2-1qg 4qv
		4rk-4u0 4uf-4vc 4ve x8g-x9u 1gow-1gp0 1gp9 1gpf-1gpo 1gpq-1gps 1gq3-1gq6 1gu8 1gua 1gue-1gug 1gui-1guj 1gul 1guo 1gvh-1gvi 1h4w-1h5t 1h5v 1hhf-1hhg
		1hhi-1hhj 1hi1-1him 1hkg-1hki 1hkk-1hl0 1hld-1hlf 1hm8-1hmb 1hme-1hmp 1ho0 1ho2-1ho3 1ho8 1hob-1hoc 1hoe-1hof 1hoh 1hok 1hoq-1hor 2oma-2on7
	`,
	k: `
		17k 17m-18f 18h-18q 19q-19r 19t-19v 1a1-1cj 1cl 1da-1db 1dm-1do 1dr 1e8 1ea-1f3 1fx-1hb 1je-1ka 1mo-1nc 1nk 1nm-1np 1nr-1nu 1o0-1oi 1om 1op-1ov
		1pc-1po 1pq-1qg 4qv 4rk-4u0 4uf-4vc 4ve x8g-x9t 1gow-1gp1 1gp3 1gp5-1gp6 1gpa-1gpi 1gpk-1gpt 1gpw 1gq3-1gq7 1gu8-1gup 1gvd-1gvi 1h4x-1h5v 1hhe-1hhg
		1hhi-1hhj 1hkg-1hl0 1hld-1hlg 1hm8-1hmp 1ho0 1ho2-1ho6 1ho8-1hof 1hoh-1hok 1hop-1hoq 2oma-2on7
	`,
	t: `
		lc-n3 n6 na-ni nk-of w3-w9 13l-14t 14v 14x-14y 150-151 153-155 174-17e 18r-19b 19s 1cm-1cs 1cv-1d0 1d3-1d4 1d6-1d9 1e9 1f4-1fu 1ie-1io 1kb-1kj 1kt
		1li-1ll 1ln-1lv 1lx-1lz 1m1-1m5 1nd-1nf 1p3-1pb 1qi-1r5 1r7-1s2 1tm 1to 1tt-1u0 1u9-1uf 1uq-1ur 1vl 1x8 1xd-1xg 1ya-1yb 1z2 1z5-1z6 20s 20x-20y
		213-214 217-218 21d 228-229 22d 22p-22q 24c 24h-24l 24n-24o 25e-25f 262-267 269 27w 27z 281-284 28j-28m 28y-28z 29u 2bk 2dc 2dg 2f0 2f2-2f4 2fa-2fc
		2fe-2fg 2fp-2fq 2g2-2g3 2gx 2ik 2j0 2jm-2jn 2kg-2kh 2m9-2mc 2n6-2n7 2o1 2qa-2qc 2qe 2sx 2t0-2t5 2tj-2tq 2wh 2wk-2wp 2wr-2ws 2x4-2xa 2zc-2zd 305 307
		309 31t-31u 31w 322-326 328 32a-32b 32e-32f 32l-32q 32s-32v 32x-330 332-335 337-33a 33c-33f 33h-33s 33u-33w 346 371-374 376-37b 37h-37i 388-389
		38e-38g 38x-390 39e 39h-39i 39p 3a5 3tp-3tr 4k2-4k3 4ky-4kz 4lu-4lv 4mq-4mr 4on-4ot 4p2 4p5-4pd 4pf 4pp 4qv 4ud-4ue 4vd 4yo-4yq 4yv-4yw 4z6 4zd-4zf
		55j-55k 55n 57a 57c-57i 57m 57p-57w 583-58c 58f 59s-5bk 5c0-5c3 5dg 5di-5dl 5ez-5f7 5fk-5fl 5gi-5gl 5go-5gp 5gs-5gt 5ie 5ig-5ih 5il 5in-5ip 5kc-5kj
		5km-5kn 5ow-5oy 5p0-5pc 5pe-5pk 5pp 5pw 5q0-5q1 5vk-5xb 6hc-6i8 8vj-8vl 928-933 9ii-9il 9ll-9lm wvj-wvm wvo-wvx wwu-wwv wz4-wz5 x6q x6z x7p-x7q xc5
		xcw-xdd xdr xeu-xf1 xfr-xg1 xhc-xhe xir xiu-xix xj0-xj1 xk5 xm1-xm6 xm9-xma xmd-xme xmr xn0 xoc xps xpu-xpw xpz-xq0 xq6-xq7 xq9 xrg-xrh xyd xyg 1dlq
		1e74-1e7j 1eyl 1f4w 1f92-1f96 1gjl-1gjn 1gjp-1gjq 1gjw-1gjz 1gl4-1gl6 1gpx-1gpy 1h5w-1h5z 1h7t-1h7x 1hgr-1hgs 1hhn-1hhr 1hio-1hj3 1hl2-1hlc 1hmq-1hmt
		1hq9 1hrs-1hs5 1htf-1htg 1hts-1htt 1hv7-1hva 1hve 1hvm 1hxc-1hxe 1hyf-1hyj 1hyl-1hyq 1i0j 1i0w-1i0x 1i2e-1i2m 1i2x-1i30 1i33 1i5r-1i5t 1i5w 1i5y-1i5z
		1i66 1i69 1ian 1iar-1iax 1ibk-1ibl 1id7-1id8 1idc 1iee-1iek 1ieo-1ies 1igr-1igw 1ihe 1iht-1ihu 1ik8-1ikf 1ikj-1ikk 1ikm 1ila 1inn-1ins 1inu 1inz-1io0
		1io3 1iuq-1iut 1iv0-1iv1 1iv4 1ivw-1ivx 1iyb-1iyi 1iyl 1iyo 1j1n 1j1p 1j1s-1j1x 1j1z 1j4t 1j4v 1j4y-1j51 1j53-1j56 1jcf-1jcn 1jcq 1jjv-1jjw 1jk3
		1jo4-1jo7 1joa-1job 1jpd-1jpi 1jpl-1jpm 1jqr 1jqt-1jqw 1jqz-1jr2 1jrl-1jrq 1jrt-1jrv 1jt6-1jti 1jtk 1jz4 1jz6-1jz8 1jza 1k4w-1k52 1k54-1k59 1k7m-1k87
		1k8a-1k8g 1k8i-1k8j 1k8l-1k8m 1kc1-1kc6 1kca 1kcc-1kcd 1kcf-1kcj 1kcn 1keo-1kep 1ket 1khc 1koj-1kok 1kow-1kox 1kqe-1kqi 1kqo 1kre 1ow0 1ow7-1owl
		1xr2-1xrd 1xrh-1xri 1zow-1zp0 1zqo-1zqu 20jz 20lr-20lu 20o4 2ftp-2ftq 2jgg-2jhp 2jhs-2jie 2jvr-2jvs 2jxj-2jxl 2jy3-2jya 2jyd-2jyj 2jze-2jzh 2k3m-2k3o
		2k4b-2k4c 2lmo-2lo6 2lob-2lpo 2lpx 2lqc 2lqz-2lr3 2lr5-2lrj 2mtc-2mti 2mtk-2mu0 2mu3-2mu9 2mub-2muc 2mue-2mui 2mxb 2n1s-2n1y 2nce 2ne4-2ne7 2nsc-2nsf
		2nzi-2nzj 2o6b 2o6e 2o6m-2o6n 2o6t 2ok0-2ok6 2on8-2onf
	`
};
