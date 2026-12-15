import { AppShell, PageHeader, StatusBadge } from '@nclms/ui';
import {
  getCollegeNav, getEvaluatorNav, getPlatformNav, getProviderNav, getStudentNav, getUniversityNav,
} from '@/lib/navigation';

type Portal = 'platform' | 'university' | 'college' | 'student' | 'provider' | 'evaluator';
type Row = Record<string, string>;

const data: Record<Portal, { title: string; description: string; institution: string; code: string; name: string; role: string; metrics: [string,string][]; rows: Row[] }> = {
  platform: {
    title:'Platform Overview', description:'Demo institution registry, memberships and platform operations.', institution:'NCLMS Central Platform', code:'PLATFORM', name:'Aarav Demo', role:'Platform Administrator',
    metrics:[['Institutions','12'],['Active users','4,860'],['Pending approvals','18'],['Audit events today','246']] ,
    rows:[
      {name:'Savitribai Phule Pune University',type:'University',code:'sppu',status:'Active',users:'1,240'},
      {name:'Modern College of Arts, Science & Commerce',type:'Autonomous College',code:'modern-college',status:'Active',users:'860'},
      {name:'Fergusson College',type:'Autonomous College',code:'fergusson',status:'Active',users:'1,120'},
      {name:'Deccan Education Society',type:'External Provider',code:'des-provider',status:'Under review',users:'42'},
    ],
  },
  university: {
    title:'University Dashboard', description:'Demo oversight of affiliated colleges, programmes, credit policy and approvals.', institution:'Demo State University', code:'DSU', name:'Dr. Meera Kulkarni', role:'University Academic Officer',
    metrics:[['Governed colleges','28'],['Active programmes','64'],['Course approvals','9'],['Recognition requests','14']],
    rows:[
      {college:'Modern College',type:'Autonomous',students:'860',programmes:'18',status:'Compliant'},
      {college:'New Arts College',type:'Affiliated',students:'1,240',programmes:'22',status:'Review due'},
      {college:'City Science College',type:'Affiliated',students:'970',programmes:'16',status:'Compliant'},
      {college:'Sahyadri Commerce College',type:'Autonomous',students:'640',programmes:'12',status:'Action required'},
    ],
  },
  college: {
    title:'College Operations', description:'Demo student registry, enrolment, learning delivery and credit administration.', institution:'Modern College of Arts, Science & Commerce', code:'MODERN', name:'Rohan Deshmukh', role:'College Administrator',
    metrics:[['Active students','860'],['Course offerings','42'],['Pending assessments','36'],['Credits approved','2,418']],
    rows:[
      {student:'Aarohi Patil',prn:'MC2026001',programme:'B.Sc. Computer Science',year:'FY',credits:'18',status:'Active'},
      {student:'Ishaan Joshi',prn:'MC2026002',programme:'B.Com.',year:'SY',credits:'24',status:'Active'},
      {student:'Sana Shaikh',prn:'MC2026003',programme:'B.A. Psychology',year:'TY',credits:'32',status:'Verification pending'},
      {student:'Vedant Kulkarni',prn:'MC2026004',programme:'B.Sc. Computer Science',year:'SY',credits:'26',status:'Active'},
    ],
  },
  student: {
    title:'Student Academic Overview', description:'Demo learning activity, attendance, assessment and credit history.', institution:'Modern College of Arts, Science & Commerce', code:'MODERN', name:'Aarohi Patil', role:'Student · B.Sc. Computer Science',
    metrics:[['Credits eligible','24'],['Credits recognised','18'],['Attendance','92%'],['Pending activities','2']],
    rows:[
      {course:'Data Structures',activity:'Lab portfolio',date:'12 Dec 2026',hours:'8',status:'Verified'},
      {course:'Communication Skills',activity:'Presentation',date:'10 Dec 2026',hours:'4',status:'Under review'},
      {course:'Community Engagement',activity:'Digital literacy drive',date:'08 Dec 2026',hours:'12',status:'Approved'},
      {course:'Environmental Studies',activity:'Field report',date:'05 Dec 2026',hours:'6',status:'Submitted'},
    ],
  },
  provider: {
    title:'Provider Operations', description:'Demo approved offerings, batches, delivery and recognition submissions.', institution:'DeepEntra Learning Foundation', code:'DEEPENTRA', name:'Nikhil Shah', role:'Provider Coordinator',
    metrics:[['Approved courses','8'],['Active batches','6'],['Learners','184'],['Hours delivered','1,260']],
    rows:[
      {course:'Applied AI Foundations',batch:'AI-DEC-26-A',learners:'32',sessions:'8 / 10',status:'In progress'},
      {course:'Digital Productivity',batch:'DP-DEC-26-B',learners:'28',sessions:'6 / 8',status:'In progress'},
      {course:'Data Analytics Essentials',batch:'DA-NOV-26-A',learners:'24',sessions:'12 / 12',status:'Completed'},
      {course:'Professional Communication',batch:'PC-DEC-26-A',learners:'36',sessions:'4 / 10',status:'In progress'},
    ],
  },
  evaluator: {
    title:'Evaluation Workspace', description:'Demo assigned evidence queue, assessment rubrics and review decisions.', institution:'Assigned Evaluation Scope', code:'EVAL', name:'Prof. Ananya Rao', role:'Academic Evaluator',
    metrics:[['Assigned batches','5'],['Evidence to review','18'],['Reviewed this week','42'],['Returned for correction','3']],
    rows:[
      {student:'Aarohi Patil',activity:'Lab portfolio',batch:'AI-DEC-26-A',submitted:'12 Dec 2026',rubric:'Technical skills',status:'Pending review'},
      {student:'Ishaan Joshi',activity:'Business case study',batch:'DP-DEC-26-B',submitted:'11 Dec 2026',rubric:'Problem solving',status:'Pending review'},
      {student:'Sana Shaikh',activity:'Community field report',batch:'CE-NOV-26-A',submitted:'10 Dec 2026',rubric:'Communication',status:'In review'},
      {student:'Vedant Kulkarni',activity:'Data analysis project',batch:'DA-NOV-26-A',submitted:'09 Dec 2026',rubric:'Analytical skills',status:'Approved'},
    ],
  },
};

const sectionRows: Record<string, Row[]> = {
  institutions:[{institution:'Modern College',type:'Autonomous College',code:'modern-college',status:'Active',students:'860'},{institution:'New Arts College',type:'Affiliated College',code:'new-arts',status:'Active',students:'1,240'},{institution:'DeepEntra Learning Foundation',type:'External Provider',code:'deepentra',status:'Approved',students:'184'}],
  colleges:[{college:'Modern College',type:'Autonomous',students:'860',status:'Compliant'},{college:'New Arts College',type:'Affiliated',students:'1,240',status:'Review due'},{college:'City Science College',type:'Affiliated',students:'970',status:'Compliant'}],
  students:[{name:'Aarohi Patil',prn:'MC2026001',programme:'B.Sc. Computer Science',year:'FY',status:'Active'},{name:'Ishaan Joshi',prn:'MC2026002',programme:'B.Com.',year:'SY',status:'Active'},{name:'Sana Shaikh',prn:'MC2026003',programme:'B.A. Psychology',year:'TY',status:'Verification pending'},{name:'Vedant Kulkarni',prn:'MC2026004',programme:'B.Sc. Computer Science',year:'SY',status:'Active'}],
  courses:[{course:'Applied AI Foundations',code:'AI101',credits:'4',batches:'2',status:'Approved'},{course:'Data Analytics Essentials',code:'DA201',credits:'3',batches:'1',status:'Approved'},{course:'Professional Communication',code:'PC105',credits:'2',batches:'3',status:'In review'}],
  attendance:[{session:'AI Foundations · Session 8',date:'15 Dec 2026',present:'29',absent:'3',status:'Completed'},{session:'Data Analytics · Session 5',date:'14 Dec 2026',present:'22',absent:'2',status:'Completed'},{session:'Communication · Session 4',date:'13 Dec 2026',present:'31',absent:'5',status:'Completed'}],
  assessment:[{student:'Aarohi Patil',submission:'Lab portfolio',rubric:'Technical skills',score:'86 / 100',status:'Approved'},{student:'Ishaan Joshi',submission:'Case study',rubric:'Problem solving',score:'—',status:'Pending'},{student:'Sana Shaikh',submission:'Field report',rubric:'Communication',score:'72 / 100',status:'In review'}],
  credits:[{student:'Aarohi Patil',activity:'AI Foundations',eligible:'4',recognised:'4',applied:'4',status:'Applied'},{student:'Ishaan Joshi',activity:'Business Case Study',eligible:'3',recognised:'3',applied:'0',status:'Recognised'},{student:'Sana Shaikh',activity:'Community Engagement',eligible:'2',recognised:'0',applied:'0',status:'Under review'}],
  providers:[{provider:'DeepEntra Learning Foundation',courses:'8',approval:'Approved',validity:'31 Mar 2027'},{provider:'DES Skill Centre',courses:'5',approval:'Approved',validity:'30 Jun 2027'},{provider:'SkillSpring Academy',courses:'3',approval:'Under review',validity:'—'}],
  'course-approvals':[{course:'Professional Communication',institution:'Modern College',submitted:'12 Dec 2026',status:'Pending review'},{course:'Applied AI Foundations',institution:'New Arts College',submitted:'10 Dec 2026',status:'Approved'}],
  policies:[{policy:'NEP Credit Framework v2',version:'2.1',effective:'01 Jun 2026',status:'Active'},{policy:'Recognition of Prior Learning',version:'1.0',effective:'01 Aug 2026',status:'Active'}],
  batches:[{batch:'AI-DEC-26-A',course:'Applied AI Foundations',learners:'32',trainer:'Nikhil Shah',status:'In progress'},{batch:'DP-DEC-26-B',course:'Digital Productivity',learners:'28',trainer:'Riya Nair',status:'In progress'}],
  evidence:[{student:'Aarohi Patil',evidence:'Lab portfolio',submitted:'12 Dec 2026',reviewer:'Prof. Ananya Rao',status:'Pending review'},{student:'Ishaan Joshi',evidence:'Business case study',submitted:'11 Dec 2026',reviewer:'Prof. Ananya Rao',status:'Pending review'}],
  history:[{decision:'Evidence approved',student:'Vedant Kulkarni',date:'09 Dec 2026',evaluator:'Prof. Ananya Rao',status:'Approved'},{decision:'Correction requested',student:'Sana Shaikh',date:'08 Dec 2026',evaluator:'Prof. Ananya Rao',status:'Returned'}],
};

function humanize(value: string) { return value.split(/[-_]/).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)).join(' '); }

export function DemoWorkspace({ portal, slug, section = [] }: { portal: Portal; slug?: string; section?: string[] }) {
  const base = portal === 'platform' ? '/platform' : portal === 'evaluator' ? '/evaluator' : `/${portal}/${slug ?? 'demo-college'}`;
  const active = section[0] ?? '';
  const config = data[portal];
  const rawNavGroups = portal === 'platform' ? getPlatformNav(active ? `${base}/${active}` : base)
    : portal === 'evaluator' ? getEvaluatorNav(active)
    : portal === 'university' ? getUniversityNav(slug ?? 'demo-university', active)
    : portal === 'college' ? getCollegeNav(slug ?? 'demo-college', active)
    : portal === 'provider' ? getProviderNav(slug ?? 'demo-provider', active)
    : [{ heading:'Student', items:getStudentNav(slug ?? 'demo-college', active) }];
  const sourceBase = portal === 'platform' ? '/platform' : portal === 'evaluator' ? '/evaluator' : `/${portal}/${slug ?? ''}`;
  const navGroups = rawNavGroups.map(group => ({
    ...group,
    items: group.items.map(item => ({ ...item, href: item.href === sourceBase ? base : `${base}${item.href.slice(sourceBase.length)}` })),
  }));
  const title = active ? (navGroups.flatMap(g=>g.items).find(i=>i.href.endsWith('/'+active))?.label ?? humanize(active)) : config.title;
  const rows = sectionRows[active] ?? config.rows;
  const columns = rows.length ? Object.keys(rows[0]) : [];
  return <AppShell portalTitle={humanize(portal)} institutionName={config.institution} institutionCode={config.code} userName={config.name} userRole={config.role} navGroups={navGroups}>
    <PageHeader title={active ? title : config.title} description={active ? `Sample ${title.toLowerCase()} records for the NCLMS demonstration workspace.` : config.description} breadcrumbs={[{label:'Demo workspace',href:base},{label:title}]} actions={<StatusBadge label="Demo data · read only" tone="warning"/>}/>
    <div className="mb-5 rounded-xl border border-[#E8DDBA] bg-[#FFF9E9] px-4 py-3 text-xs leading-5 text-[#765A1B]">
      Demonstration environment. All names, identifiers, records and figures below are fictional sample data. Changes are not saved to an institutional database.
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {config.metrics.map((metric,i)=><div key={i} className="rounded-xl border border-[#E4EAF0] bg-white p-4"><p className="text-xs text-slate-500">{metric[0]}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-[#18364D]">{metric[1]}</p><p className="mt-1 text-[10px] text-slate-400">Sample data</p></div>)}
    </div>
    <section className="mt-5 overflow-hidden rounded-xl border border-[#E4EAF0] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EDF1] px-5 py-4"><div><h2 className="text-sm font-semibold text-[#18364D]">{active ? `${title} records` : 'Recent records'}</h2><p className="mt-1 text-xs text-slate-500">Example records to explore the portal layout and data relationships.</p></div><span className="rounded-md bg-[#F2F6F8] px-2.5 py-1 text-[10px] font-semibold text-slate-500">{rows.length} sample records</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-[#F8FAFB] text-[10px] uppercase tracking-wider text-slate-500"><tr>{columns.map(c=><th key={c} className="px-5 py-3 font-semibold">{humanize(c)}</th>)}</tr></thead><tbody className="divide-y divide-[#EDF1F4]">{rows.map((row,i)=><tr key={i} className="hover:bg-[#FAFCFD]">{columns.map(c=><td key={c} className="whitespace-nowrap px-5 py-3.5 text-slate-700">{row[c]}</td>)}</tr>)}</tbody></table></div>
    </section>
    <p className="mt-4 text-[11px] text-slate-400">Demo accounts are for product review only. Live institutional authentication, permissions and database records are separate.</p>
  </AppShell>;
}
