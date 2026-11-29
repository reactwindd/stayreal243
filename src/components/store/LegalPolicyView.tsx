"use client";

import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/admin/LocaleProvider";
import { formatMYR } from "@/lib/format";
import type { PublicStoreInfo } from "@/lib/store-queries";

interface PolicySection {
  heading: string;
  paragraphs: string[];
}

export function LegalPolicyView({
  kind,
  store,
}: {
  kind: "terms" | "privacy";
  store: PublicStoreInfo;
}) {
  const { locale, t } = useLocale();
  const isZh = locale === "zh";
  const eastFeeText = formatMYR(store.eastShippingCents);

  const termsContent = isZh
    ? {
        title: "服务条款与购物须知",
        subtitle: `适用于 ${store.brandName} 的所有定制饰品订单与浏览服务。`,
        updated: "最后更新：2026年11月",
        sections: [
          {
            heading: "1. 定制与按单采购说明",
            paragraphs: [
              `${store.brandName} 所展示的莫桑钻与925纯银等饰品均为按单定制或合作工坊按单采购（Made-to-Order）。商品图片的金属光泽、折射及佩戴效果可能因拍摄光线或屏幕显示而略有细微差异。`,
            ],
          },
          {
            heading: "2. 价格与马来西亚配送费用",
            paragraphs: [
              `本站所有标价均以马来西亚林吉特（MYR / RM）结算。确认下单时显示的金额即为当前订单应付款项。`,
              `配送规则：西马地区免运费（RM 0.00）；东马地区加收 ${eastFeeText} 运费。收件地址、收件人姓名及联系电话须由顾客在下单时确保准确无误。`,
            ],
          },
          {
            heading: "3. 付款核验与订单确认",
            paragraphs: [
              `顾客需通过指定的 DuitNow 或银行转账方式完成付款，并上传清晰的付款凭证截图或 PDF。所有订单均需经过人工核对付款到账后，方正式确认并安排采购/制作。`,
              `如提交虚假、重复使用、模糊无法辨识或金额不符的凭证，本店有权拒绝或取消该笔订单。`,
            ],
          },
          {
            heading: "4. 戒圈尺寸、克拉及款式选择",
            paragraphs: [
              `请在加入购物车及提交订单前仔细核对款式材质、主石克拉数及戒圈尺寸（含自定义尺寸）。订单一经付款核验并进入采购/定制流程，恕无法更改尺寸、款式或取消订单。`,
            ],
          },
          {
            heading: "5. 不退款政策",
            paragraphs: [store.refundPolicyText],
          },
          {
            heading: "6. 条款调整",
            paragraphs: [
              `${store.brandName} 保留根据运营需要适时更新本服务条款及价格规则的权利；已确认付款的订单按当时提交之条款执行。`,
            ],
          },
        ] as PolicySection[],
      }
    : {
        title: "Terms & Conditions",
        subtitle: `Applicable to browsing and orders placed with ${store.brandName}.`,
        updated: "Last updated: November 2026",
        sections: [
          {
            heading: "1. Made-to-Order Craftsmanship",
            paragraphs: [
              `Pieces listed on ${store.brandName} are made to order or sourced just-in-time from our partner ateliers. Natural light, screen calibration, and handcrafted finishing may produce minor visual differences from product photography.`,
            ],
          },
          {
            heading: "2. Pricing & Malaysia Shipping",
            paragraphs: [
              `All listed prices are stated in Malaysian Ringgit (MYR). Pricing shown for your selected variant, carat option, and shipping region at checkout reflects the total payable amount.`,
              `Shipping rates: West Malaysia enjoys free shipping (RM 0.00); East Malaysia carries a ${eastFeeText} shipping fee. Buyers are responsible for ensuring recipient name, phone number, and delivery address are complete and accurate.`,
            ],
          },
          {
            heading: "3. Payment & Receipt Verification",
            paragraphs: [
              `Orders paid via DuitNow or bank transfer require uploading a clear payment receipt. Orders are queued for fulfillment only after manual payment verification.`,
              `We reserve the right to reject or cancel any order with altered, duplicate, unreadable, or mismatched payment receipts.`,
            ],
          },
          {
            heading: "4. Ring Sizing & Option Accuracy",
            paragraphs: [
              `Please verify your chosen style/finish, carat weight, and ring size (including custom ring size entries) carefully before placing an order. Once payment is verified and production or procurement begins, specifications cannot be modified or cancelled.`,
            ],
          },
          {
            heading: "5. Non-Refundable Policy",
            paragraphs: [store.refundPolicyText],
          },
          {
            heading: "6. Updates to Terms",
            paragraphs: [
              `${store.brandName} may update these terms and pricing policies from time to time. Orders are governed by the terms in effect at the time the order is submitted.`,
            ],
          },
        ] as PolicySection[],
      };

  const privacyContent = isZh
    ? {
        title: "隐私政策与个人资料说明",
        subtitle: `说明 ${store.brandName} 如何收集、使用并保护您的订单与个人联系资料。`,
        updated: "最后更新：2026年11月",
        sections: [
          {
            heading: "1. 我们收集的资料",
            paragraphs: [
              `当您在本网站提交订单或联系购买时，我们仅收集履行订单所需的资料，包括：姓名、联系电话、Instagram 账号（如填写）、收货地址、订单备注/尺寸要求以及您上传的付款凭证文件。`,
            ],
          },
          {
            heading: "2. 资料使用目的",
            paragraphs: [
              `您提供的个人资料仅用于：核对付款到账情况、向合作工坊下单定制（仅限必要规格及尺寸，不含不必要的个人敏感信息）、安排本地快递配送及提供订单进度沟通。我们不会将您的个人资料出售或出租给第三方营销机构。`,
            ],
          },
          {
            heading: "3. 付款凭证与数据安全存储",
            paragraphs: [
              `您上传的付款凭证文件存储于受访问权限保护的私有对象存储中，绝不公开展示或生成公开目录链接，仅限授权管理员在核对订单时临时签名查看。订单资料存放于受加密传输保护的数据库服务中。`,
            ],
          },
          {
            heading: "4. 第三方披露限制",
            paragraphs: [
              `除因寄送包裹需要向物流快递公司提供您的收件姓名、电话与地址，或依法配合主管机关合规要求外，我们不会向无关第三方披露您的个人资料。`,
            ],
          },
          {
            heading: "5. Cookie 与浏览器本地存储",
            paragraphs: [
              `本站仅使用实现基本购物功能所需的浏览器存储：` +
                `（1）浏览器 localStorage（stayreal243_bag_v1）用于保存您的购物车饰品与地区选择；` +
                `（2）语言偏好 Cookie（stayreal243_locale）用于记住英文/中文界面；` +
                `（3）后台管理区域使用严格必要的身份验证安全 Cookie。`,
            ],
          },
          {
            heading: "6. 查询、更正与删除权（PDPA）",
            paragraphs: [
              `依据马来西亚个人资料保护原则，您有权随时联系 ${store.brandName} 查询或请求更正您的联系与收件资料，或在无未完成订单及法定留存义务的前提下申请删除您的顾客档案。`,
            ],
          },
        ] as PolicySection[],
      }
    : {
        title: "Privacy Policy",
        subtitle: `How ${store.brandName} collects, uses, and safeguards your order and personal information.`,
        updated: "Last updated: November 2026",
        sections: [
          {
            heading: "1. Information We Collect",
            paragraphs: [
              `When you submit an order or inquiry through ${store.brandName}, we collect only the information needed to fulfill your purchase: customer name, phone number, Instagram handle (if provided), shipping address, ring size/custom notes, and your uploaded payment receipt.`,
            ],
          },
          {
            heading: "2. How We Use Your Information",
            paragraphs: [
              `Your information is used solely to verify payment, arrange made-to-order fulfillment, ship parcels to your address, and communicate order updates or support. We never sell or rent your personal data to third-party advertisers.`,
            ],
          },
          {
            heading: "3. Private Storage of Payment Receipts & Data",
            paragraphs: [
              `Uploaded payment receipts are stored in private access-controlled object storage (never publicly listed) and can only be viewed via short-lived authenticated links by authorized store administrators for payment review. Order records are stored in encrypted database infrastructure.`,
            ],
          },
          {
            heading: "4. Third-Party Sharing",
            paragraphs: [
              `We share delivery recipient details (name, phone number, and shipping address) only with parcel courier providers to complete your delivery, or where required by applicable law.`,
            ],
          },
          {
            heading: "5. Cookies & Browser Storage",
            paragraphs: [
              `This storefront uses only functional browser storage needed for shopping and preferences: localStorage ("stayreal243_bag_v1") to retain your shopping cart and shipping region, a language preference cookie ("stayreal243_locale"), and strictly necessary authentication cookies for the protected admin area.`,
            ],
          },
          {
            heading: "6. Access, Correction & Deletion Requests (PDPA)",
            paragraphs: [
              `Consistent with Malaysian personal data protection principles, you may contact ${store.brandName} through our official ordering channel to request access to, correction of, or deletion of your saved contact details once active order obligations are complete.`,
            ],
          },
        ] as PolicySection[],
      };

  const doc = kind === "terms" ? termsContent : privacyContent;
  const Icon = kind === "terms" ? FileText : ShieldCheck;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.store.backToCatalog}
        </Link>

        <div className="flex items-center gap-2 text-xs font-medium">
          <Link
            href="/terms"
            className={`rounded-full border px-3 py-1 transition ${
              kind === "terms"
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.store.termsLink}
          </Link>
          <Link
            href="/privacy"
            className={`rounded-full border px-3 py-1 transition ${
              kind === "privacy"
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.store.privacyLink}
          </Link>
        </div>
      </div>

      <article className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-10">
        <header className="border-b border-zinc-100 pb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
            <Icon className="h-3.5 w-3.5" />
            <span>{store.brandName}</span>
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            {doc.title}
          </h1>
          <p className="mt-2 text-sm text-zinc-600">{doc.subtitle}</p>
          <p className="mt-2 text-xs text-zinc-400">{doc.updated}</p>
        </header>

        <div className="mt-7 space-y-7">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2.5">
              <h2 className="text-base font-semibold text-zinc-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="text-sm leading-relaxed text-zinc-600"
                >
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
