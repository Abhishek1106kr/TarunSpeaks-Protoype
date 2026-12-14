# Course funnel: events and A/B tests

Scope: `/courses`, `/courses/personal-branding`, `/courses/personal-branding-mentorship`, `/courses/digital-marketing`, `/courses/enrol`.

## What we optimise

We optimise paid enrolments and revenue, not clicks.

| Metric | Definition |
|---|---|
| **Purchase conversion** (primary) | `payment_succeeded` ÷ unique visitors with `course_viewed`, per course |
| **Revenue per visitor** (primary for any price or plan test) | sum of `payment_succeeded.value` ÷ unique visitors with `course_viewed` |
| **Checkout abandonment** | visitors with `checkout_abandoned` ÷ visitors who engaged with the checkout |
| **Checkout completion** | `payment_succeeded` ÷ `checkout_started` with `destination=razorpay` |

`payment_succeeded` fires only after the server has verified Razorpay's signature (`confirmPayment`). Payments made on Topmate are not visible to the site, so purchase conversion can only be measured once Razorpay keys are live. Until then, read `checkout_started` with `destination=topmate` as intent, not revenue.

## Events (lib/analytics.ts)

Events are forwarded to Google tag or GTM only if one is installed. No analytics provider is connected yet, so nothing is recorded until one is. No event carries a name, email or phone number.

| Event | Fired when | Key properties |
|---|---|---|
| `course_viewed` | a course page loads | `course` (`pbc`, `pbc-mentorship`, `rmdm`, `catalog`), `price`, `coupon` |
| `plan_compared` | the compare table is 35% in view, or the course finder gives a result | `source` (`table` or `finder`), `result` |
| `coupon_applied` | a code is accepted at checkout | `course`, `plan`, `code` |
| `checkout_started` | Pay clicked (Razorpay), or the Topmate link clicked | `course`, `plan`, `destination`, `value`, `coupon` |
| `payment_succeeded` | server verified the Razorpay payment | `course`, `plan`, `value`, `currency` |
| `payment_failed` | order not created, checkout script failed, Razorpay reported failure, or verification failed | `course`, `reason` |
| `checkout_abandoned` | someone who touched the checkout leaves or closes the payment window without paying | `course`, `stage` (`form` or `payment_window`) |

Every event also carries `exp_<test>=<variant>` for any test the visitor is in.

## Running a test

The switch is in `lib/experiments.ts`. No paid testing service is used.

1. **Turn it on:** set `NEXT_PUBLIC_EXPERIMENTS=on` on Vercel. With it unset, every visitor sees control and no cookie is written.
2. **Assignment:** on the first visit the server picks a variant 50/50. `components/course/ExperimentCookie.tsx` stores it in `ts_exp_<name>` for 30 days, so returning visitors keep the same variant.
3. **Rules:**
   - Run one test per page at a time.
   - Fix the sample size and end date before starting, and don't stop early because a result looks good. That's the peeking problem.
   - Decide on the primary metric. Treat guardrails as vetoes.

### Sample size

Per variant, at 95% confidence (two-sided) and 80% power. The relative lift is the smallest change worth detecting.

| Baseline purchase conversion | 20% lift | 50% lift |
|---|---|---|
| 1% | ~43,000 | ~7,700 |
| 3% | ~14,000 | ~2,500 |
| 5% | ~8,200 | ~1,500 |

A cohort of 30 seats will not produce enough purchases to detect small lifts in one cohort. Plan each test to run across cohorts, or test only bold changes (50% lift) and accept that small effects can't be seen. If a test can't reach its sample size within two cohorts, don't run it. Make the change on judgement and watch the guardrails instead.

## Tests

### T1. Proof before curriculum (implemented, off by default)

- **Name:** `pbc_proof_first`
- **Pages:** both Personal Branding pages
- **Hypothesis:** visitors who see Tarun's credentials and real Topmate reviews before the six-week curriculum will trust the course earlier and buy more often. We'll know from purchase conversion.
- **Control:** curriculum, then the instructor and reviews section.
- **Variant `proof_first`:** the instructor and reviews section moves above the curriculum. Nothing else changes.
- **Primary metric:** purchase conversion (Personal Branding).
- **Secondary metrics:**
  - scroll depth to `#checkout`;
  - `checkout_started` rate.
- **Guardrails:**
  - `checkout_abandoned` rate must not rise more than 10% relative;
  - refund requests per enrolment must not rise.
- **Sample size:** at a 3% baseline and a 50% lift, about 2,500 visitors per variant.

### T2. Struck list price beside the hero CTA (defined, not implemented)

- **Hypothesis:** the published list price beside the button anchors value before the visitor reaches checkout, which raises revenue per visitor.
- **Control:** CTA plus the line "~~₹24,999~~ list price, you save ₹10,000".
- **Variant:** CTA plus "Lifetime access. 30 seats." with no list price in the hero. The list price still shows at checkout.
- **Primary metric:** revenue per visitor.
- **Guardrails:**
  - `checkout_abandoned` at the `form` stage;
  - refund rate.
- **Note:** both prices are Tarun's published Topmate prices. Neither variant may show a price he has not published.

### T3. Mentorship cross-sell inside the checkout column (defined, not implemented)

- **Hypothesis:** standard-course visitors who see the mentorship course next to the checkout trade up more often, raising revenue per visitor without lowering purchases.
- **Control:** the "Want 1:1 time with Tarun?" box in the enrol section.
- **Variant:** the same box moved directly under the order summary.
- **Primary metric:** revenue per visitor across both Personal Branding courses.
- **Guardrail:** standard-course purchase conversion must not drop more than 10% relative.

### T4. Course finder above the course cards (defined, not implemented)

- **Hypothesis:** answering "which course is for me" before showing three cards reduces choice overload on `/courses`. More visitors then reach a course page and buy.
- **Control:** cards first, then the finder.
- **Variant:** the finder first, then the cards.
- **Primary metric:** purchase conversion from `/courses` sessions.
- **Secondary metric:** click-through to course pages.
- **Guardrail:** `/courses` bounce rate.

## What we never test

- **Fake scarcity:** seat counts, "only X left" or deadlines that aren't in the admin batch data.
- **Unpublished prices:** prices or discounts Tarun hasn't published.
- **Invented proof:** made-up reviews, outcomes or guarantees.
- **Hidden fees:** hiding the Topmate platform fee note.
