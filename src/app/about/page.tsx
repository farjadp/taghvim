// ============================================================================
// Source: src/app/about/page.tsx
// Version: 0.9.20 — 2026-12-11
// Why: Static about page: what the app does, what it deliberately leaves out.
// Env / Deps: Server component; shares SiteHeader/SiteFooter with the contact page.
// ============================================================================

import type { Metadata } from "next";
import { breadcrumbStructuredData, pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/structured-data";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CalendarDays, ArrowLeftRight, Hourglass, MapPin, Globe, ShieldCheck, Flame, Palette, CalendarPlus, ArrowUpLeft } from "lucide-react";
import { ZODIAC_NOTICE } from "@/lib/zodiac";
import { FEED_NAME } from "@/lib/ics";

export const metadata: Metadata = pageMetadata({
  title: "درباره ما | تقویم",
  description: "معرفی تقویم ایرانی، اهداف و امکانات پروژهٔ تقویم.",
  path: "/about",
});

// Sections: intro, features, limitations (disclaimers), credits
export default function AboutPage() {
  return (
    <>
      <SiteHeader active="about" />
      <StructuredData data={breadcrumbStructuredData("درباره ما", "/about")} />
      <main className="mx-auto max-w-[820px] px-5 pt-12 pb-16 sm:px-8">
        <div className="mb-10">
          <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">درباره تقویم</h1>
          <p className="mt-3 text-sm leading-7 text-muted">
            تقویم ایرانی برای وب. تاریخ شمسی، میلادی و قمری را کنار هم نشان می‌دهد،
            مناسبت‌ها را فهرست می‌کند و چند ابزار تاریخ دارد. حساب کاربری، تبلیغات و
            پایگاه داده ندارد.
          </p>
        </div>

        <section id="why" className="mb-12 scroll-mt-24">
          <h2 className="mb-4 text-lg font-semibold text-ink">چرا ساخته شد؟</h2>
          <div className="space-y-4 text-sm leading-7 text-muted">
            <p>
              تقویم‌های فارسیِ موجود شلوغ‌اند: تبلیغات، پاپ‌آپ، و بخش‌هایی که کسی دنبالشان
              نیامده. اینجا فقط تاریخ، مناسبت و چند ابزار هست.
            </p>
            <p>
              داده‌ای از تو ذخیره نمی‌شود، جز چند تنظیم در مرورگر خودت. هرجا هم که عدد قطعی
              نیست، مثل تعطیلات قمری، همان‌جا نوشته شده است.
            </p>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="mb-5 text-lg font-semibold text-ink">امکانات</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FeatureCard icon={<CalendarDays size={20} />} title="تقویم ماهانه">
              نمایش گرید شمسی با شروع هفته از شنبه، ناوبری ماه/سال و بازگشت سریع به امروز.
            </FeatureCard>
            <FeatureCard icon={<Globe size={20} />} title="تاریخ‌های موازی">
              تاریخ شمسی، میلادی و قمری به‌صورت هم‌زمان برای هر روز، به‌همراه برج فلکی همان
              روز. اگر بیرون از ایران باشی، ساعت خودت و تا دو شهر دلخواه هم می‌آید.
            </FeatureCard>
            <FeatureCard icon={<ArrowLeftRight size={20} />} title="تبدیل تاریخ">
              تبدیل بین شمسی، میلادی و قمری با اعتبارسنجی ورودی.
            </FeatureCard>
            <FeatureCard icon={<Hourglass size={20} />} title="ابزارهای تاریخ">
              محاسبهٔ فاصلهٔ بین دو تاریخ و محاسبهٔ سن.
            </FeatureCard>
            <FeatureCard icon={<MapPin size={20} />} title="اوقات شرعی">
              اوقات شرعی ۱۲ شهر ایران با روش محاسبهٔ تهران. با کلید «مذهبی» در راهنمای
              زیر تقویم روشن می‌شود؛ نمایش مناسبت‌های دولتی مستقل است.
            </FeatureCard>
            <FeatureCard icon={<Flame size={20} />} title="یادبود جاویدنامان">
              در هر بار باز شدن صفحه، نام و عکس یکی از جان‌باختگان شناسایی‌شدهٔ ۱۸ و ۱۹ دی،
              با پیوند به صفحهٔ او در فهرست منبع. با کلید «یادبود» در راهنمای زیر تقویم
              می‌توانی این پنل را پنهان یا دوباره نمایش بدهی.
            </FeatureCard>
            <FeatureCard icon={<Palette size={20} />} title="پوسته و قلم">
              حالت تیره، سه اندازهٔ قلم و پنج قلم فارسی، از منوی تنظیمات در نوار بالا.
            </FeatureCard>
            <FeatureCard icon={<ShieldCheck size={20} />} title="حریم خصوصی">
              بدون حساب کاربری، بدون پایگاه داده، بدون آمارگیری. چند تنظیم فقط در مرورگر
              خودت می‌ماند. جزئیاتش در بخش «حریم خصوصی» همین صفحه.
            </FeatureCard>
          </div>
        </section>

        {/* The how-to lives on /help; duplicating it here would be two copies
            of the same instructions drifting apart. This keeps the caveat, which
            is a fact about the data, and points at the steps. */}
        <section id="subscribe" className="mb-12 scroll-mt-24">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-ink">
            <CalendarPlus size={20} className="text-forest" />
            افزودن به تقویم گوگل و اپل
          </h2>
          <div className="space-y-4 text-sm leading-7 text-muted">
            <p>
              می‌توانی {FEED_NAME} را به تقویم گوشی یا رایانه‌ات اضافه کنی تا داخل همان
              تقویمی بیاید که هر روز باز می‌کنی.{" "}
              <Link href="/help#subscribe" className="font-medium text-forest underline">مراحلش در راهنما</Link> نوشته شده است.
            </p>
            <p>
              <strong className="font-medium text-ink">تعطیلات مذهبی قمری در این فهرست نیست.</strong>{" "}
              تاریخشان بر پایهٔ رؤیت هلال تعیین می‌شود و اینجا فقط سه تاریخ از سال ۱۴۰۵ بر
              پایهٔ تقویم رسمی تثبیت شده است. پس این فهرست تقویم رسمی کامل نیست و برای
              برنامه‌ریزی تعطیلات قمری به آن تکیه نکن.
            </p>
          </div>
        </section>

        {/* A real privacy section, not a feature card: the Chrome Web Store
            listing points at #privacy, and a store listing must be able to
            link to something that says exactly what is stored and what leaves
            the browser. Writing it is what caught the README's false claim
            that nothing is requested from a third party — the memorial photo
            is. Say so here rather than round it down to zero. */}
        <section id="privacy" className="mb-12 scroll-mt-24">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-ink">
            <ShieldCheck size={20} className="text-forest" />
            حریم خصوصی
          </h2>
          <div className="space-y-4 text-sm leading-7 text-muted">
            <p>
              حساب کاربری وجود ندارد، پایگاه دادهٔ کاربران وجود ندارد، و هیچ ابزار آماری یا
              تبلیغاتی روی این سایت نیست. چیزی دربارهٔ تو ثبت یا به جایی فرستاده نمی‌شود.
            </p>

            <h3 className="pt-2 text-sm font-semibold text-ink">چه چیزی ذخیره می‌شود</h3>
            <p>
              شش تنظیم، فقط در حافظهٔ مرورگر خودت و فقط روی همین دستگاه: شهر اوقات شرعی،
              پوسته، قلم، اندازهٔ قلم، ساعت شهرهای انتخابی، و اینکه کدام دسته از مناسبت‌ها
              را می‌بینی. هیچ‌کدام به سرور ما نمی‌رسد؛ ما اصلاً سروری برای نگه‌داشتنشان
              نداریم. پاک کردن دادهٔ سایت در مرورگر، همه را برمی‌گرداند به حالت اول.
            </p>
            {/* The seventh item is not a setting, and saying «تنظیمات» about it would be a
                lie of category: it is content, and the content is people's names. */}
            <p>
              و یک چیز که تنظیم نیست: اگر در{" "}
              <Link href="/#dates" className="font-medium text-forest underline">تاریخ‌های من</Link>{" "}
              تولد یا سالگردی وارد کنی، عنوان و تاریخی که نوشته‌ای هم در همان حافظهٔ مرورگر
              ذخیره می‌شود. این تنها چیزی است که ذخیره می‌کنیم و <strong>محتوا</strong> است نه
              تنظیم، و ممکن است اسم آدم‌ها در آن باشد. باز هم به هیچ سروری نمی‌رسد، بین
              دستگاه‌هایت همگام نمی‌شود، و با پاک کردن دادهٔ سایت از بین می‌رود — و همان‌جا
              می‌شود تک‌تکشان را پاک کرد. اگر هیچ تاریخی وارد نکنی، اصلاً چیزی نوشته نمی‌شود.
            </p>

            <h3 className="pt-2 text-sm font-semibold text-ink">چه چیزی از بیرون بارگذاری می‌شود</h3>
            <p>
              یک چیز: <strong className="font-medium text-ink">عکس بخش یادبود</strong>، که از
              همان جایی می‌آید که فهرست جاویدنامان منتشر شده است. یعنی مرورگر تو یک درخواست
              به آن سرویس می‌فرستد و آن سرویس نشانی آی‌پی تو را می‌بیند، مثل هر تصویری که در
              وب باز می‌کنی. نشانی صفحه‌ای که از آن آمده‌ای فرستاده نمی‌شود.
            </p>
            <p>
              اگر کلید «یادبود» را در راهنمای زیر تقویم خاموش کنی، آن عکس بارگذاری نمی‌شود و
              دیگر <strong className="font-medium text-ink">هیچ درخواستی به بیرون از این سایت نمی‌رود</strong>.
              قلم‌ها، آیکن‌ها و کل تقویم روی همین سرور میزبانی می‌شوند.
            </p>
            {/* The rates are read server to server: worth saying, because a visitor seeing
                Telegram's name might reasonably assume their browser goes there. */}
            <p>
              نرخ‌های زبانهٔ «نرخ ارز» را سرور ما روزی چند بار از یک کانال عمومی تلگرام می‌خواند
              و همراه صفحه می‌فرستد؛ مرورگر تو به تلگرام وصل نمی‌شود و چیزی دربارهٔ تو به آن
              کانال نمی‌رسد.
            </p>

            <h3 className="pt-2 text-sm font-semibold text-ink">افزونهٔ کروم و فایرفاکس</h3>
            <p>
              افزونهٔ تب جدید، در کروم و در فایرفاکس، هیچ مجوزی نمی‌خواهد و <strong className="font-medium text-ink">هیچ
              درخواست شبکه‌ای نمی‌فرستد</strong>؛ یادبود در آن نیست، پس آن یک استثنا هم وجود
              ندارد. تنظیماتش جدا از سایت و در حافظهٔ خود افزونه می‌ماند. یک بررسی خودکار
              بعد از هر بیلد، نبودِ هر درخواست شبکه‌ای را در بستهٔ نهایی تأیید می‌کند.
            </p>

            {/* Every sentence here was checked against the code on 11 Dec 2026:
                AndroidManifest.xml (no INTERNET, allowBackup=false, data_extraction_rules
                with cloud-backup and device-transfer), AppDelegate.swift (the backup flag is
                SET; that iOS honours it was only seen on the simulator, so it is worded as a
                request), FileExportPlugin.kt / .swift (a share sheet the person opens),
                WidgetSyncPlugin.kt / .swift (five view booleans, no dates). */}
            <h3 className="pt-2 text-sm font-semibold text-ink">برنامهٔ اندروید و آیفون/آیپد</h3>
            <p>
              برنامه‌ها همان تقویم افزونه‌اند و{" "}
              <strong className="font-medium text-ink">هیچ درخواستی به اینترنت نمی‌فرستند</strong>؛
              یادبود جاویدنامان در آن‌ها نیست. در اندروید این را خودِ سیستم تضمین می‌کند:
              برنامه اجازهٔ دسترسی به اینترنت ندارد. تنظیمات و «تاریخ‌های من» در برنامه جدا از
              سایت و افزونه و فقط در خود برنامه نگه داشته می‌شوند؛ «تاریخ‌های من» محتواست نه
              تنظیم، و ممکن است نام آدم‌ها را داشته باشد. در اندروید پشتیبان‌گیری ابری و
              انتقال به گوشی تازه کنار گذاشته شده است؛ در آیفون و آیپد برنامه از سیستم
              می‌خواهد این داده‌ها را در پشتیبان دستگاه نگذارد. فایل «تاریخ‌های من» و کارت
              روز فقط وقتی از گوشی بیرون می‌روند که خودت در برگهٔ اشتراک‌گذاری جایی برایشان
              انتخاب کنی. ویجت‌ها فقط تنظیمات نمایش را
              می‌خوانند، نه تاریخ‌های تو را.
            </p>

            <h3 className="pt-2 text-sm font-semibold text-ink">میزبانی</h3>
            <p>
              مثل هر سایت دیگری، سرور میزبان برای کارکرد و امنیت لاگ‌های فنی معمول را نگه
              می‌دارد. ما از آن‌ها برای شناسایی یا ردیابی کسی استفاده نمی‌کنیم و چیزی به آن
              اضافه نکرده‌ایم.
            </p>
            <p className="text-xs">آخرین به‌روزرسانی: ۲۰ آذر ۱۴۰۵</p>
          </div>
        </section>

        {/* Everything that used to crowd the footer: who built it, the company,
            the repository and the way to reach us, in one place. */}
        <section id="links" className="mb-12 scroll-mt-24">
          <h2 className="mb-4 text-lg font-semibold text-ink">پیوندها و تماس</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/contact" className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink hover:border-forest">
              تماس با ما
              <span className="text-xs text-muted">ایمیل، تلفن و شبکه‌های اجتماعی</span>
            </Link>
            <Link href="/help" className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink hover:border-forest">
              راهنمای استفاده
              <span className="text-xs text-muted">چطور هر کاری را انجام بدهی</span>
            </Link>
            <ExternalLink href="https://github.com/farjadp/taghvim" title="کد پروژه در گیت‌هاب" note="متن‌باز، برای دیدن و بررسی" />
            <ExternalLink href="https://farjadp.com" title="فرجاد پورمحمد" note="سازندهٔ این پروژه" />
            <ExternalLink href="https://www.ashavid.ca" title="اشاویید" note="شرکتی که این پروژه زیر آن ساخته شد" />
          </div>
        </section>

        <section className="rounded-2xl bg-leaf px-6 py-7">
          <h2 className="mb-2 text-base font-semibold text-forest">تکنولوژی</h2>
          <p className="text-sm leading-6 text-muted">
            ساخته‌شده با Next.js، React، TypeScript و Tailwind CSS. تقویم شمسی با
            <span dir="ltr"> jalaali-js </span> و اوقات شرعی با
            <span dir="ltr"> adhan </span> محاسبه می‌شوند. هر پنج قلم روی همین سرور میزبانی می‌شوند و هیچ درخواستی به سرور دیگری نمی‌رود.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

// One outbound row in the links section
function ExternalLink({ href, title, note }: { href: string; title: string; note: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink hover:border-forest">
      <span className="flex items-center gap-1.5">{title}<ArrowUpLeft size={12} className="text-muted" /></span>
      <span className="text-xs text-muted">{note}</span>
    </a>
  );
}

// One feature tile: icon, title, one-sentence description
function FeatureCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-leaf text-forest">{icon}</div>
      <h3 className="mb-1.5 text-sm font-semibold text-ink">{title}</h3>
      <p className="text-xs leading-6 text-muted">{children}</p>
    </div>
  );
}
