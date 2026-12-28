import { PageHeader } from '@/shared/ui/primitives';
import { useApp } from '@/app/providers/AppProvider';
import { useDocumentMeta } from '@/core/hooks/useDocumentMeta';
import { routeByKey } from '@/core/config/site';
import { LEGAL_SECTIONS, LEGAL_UPDATED } from '@/core/data/legal';
import { Reveal } from '@/shared/ui/useReveal';
import { SectionNav } from '@/shared/ui/SectionNav';

const meta = routeByKey('legal');

export default function LegalPage() {
  const { lang } = useApp();
  const tr = lang === 'tr';
  useDocumentMeta(
    meta.title[lang],
    tr ? 'Gizlilik politikası (KVKK) ve kullanım şartları.' : 'Privacy policy and terms of use.',
  );

  const navSections = LEGAL_SECTIONS.map((s) => ({ id: s.id, label: s.title[lang] }));

  return (
    <section className="relative py-20 lg:py-28 pt-32">
      <SectionNav sections={navSections} />
      <div className="mx-auto max-w-4xl px-6">
        <Reveal>
          <PageHeader
            eyebrow={tr ? 'Yasal' : 'Legal'}
            title={tr ? 'Gizlilik & Şartlar' : 'Privacy & Terms'}
            intro={LEGAL_UPDATED[lang]}
            className="mb-12 max-w-3xl"
          />
        </Reveal>

        <div className="space-y-8">
          {LEGAL_SECTIONS.map((s, i) => (
            <Reveal key={s.id} delay={i * 50}>
              <div id={s.id} className="scroll-mt-28 rounded-2xl eco-card p-6 md:p-10 border-l-4 border-l-cyan-500">
                <h2 className="font-display text-[22px] tracking-tight text-slate-900 dark:text-slate-100 mb-6">{s.title[lang]}</h2>
                <div className="space-y-5">
                  {s.items[lang].map((item) => (
                    <div key={item.h}>
                      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{item.h}</h3>
                      <p className="mt-1 text-[14.5px] text-slate-700 dark:text-slate-300 leading-[1.75]">{item.p}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
