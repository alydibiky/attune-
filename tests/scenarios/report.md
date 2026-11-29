# Scenario run — 2500 sentences, 2480 right (99.2%)

| group | sentences | wrong | right % |
|---|---|---|---|
| moneyask | 20 | 4 | 80.0 |
| mission | 5 | 1 | 80.0 |
| gk_ar | 19 | 3 | 84.2 |
| notmoney | 21 | 3 | 85.7 |
| teach | 10 | 1 | 90.0 |
| deadline | 12 | 1 | 91.7 |
| note | 12 | 1 | 91.7 |
| gk_en | 42 | 2 | 95.2 |
| multi | 145 | 4 | 97.2 |
| debt_ar | 131 | 0 | 100.0 |
| spend_en | 373 | 0 | 100.0 |
| debt_en | 144 | 0 | 100.0 |
| plan | 79 | 0 | 100.0 |
| typos | 34 | 0 | 100.0 |
| income | 104 | 0 | 100.0 |
| todo | 29 | 0 | 100.0 |
| remind_ar | 163 | 0 | 100.0 |
| mixed | 64 | 0 | 100.0 |
| spend_fr | 153 | 0 | 100.0 |
| questions_with_amounts | 135 | 0 | 100.0 |
| agent | 85 | 0 | 100.0 |
| remind_en | 212 | 0 | 100.0 |
| spend_ar | 317 | 0 | 100.0 |
| calc | 136 | 0 | 100.0 |
| open | 33 | 0 | 100.0 |
| talk | 18 | 0 | 100.0 |
| remind_fr | 4 | 0 | 100.0 |

## What went wrong (a few examples of each)

### deadline
- **→ chat** × 1: «return the shoes before Friday»

### gk_ar
- **→ ask:world** × 2: «سعر الدهب النهارده كام؟» · «مين كسب الماتش امبارح؟»
- **→ email** × 1: «اكتبلي ايميل اطلب فيه اجازة»

### multi
- **→ list** × 2: «coffee 12 and a gift 85» · «a gift 45 and coffee 35»
- **→ confirm** × 1: «هدية 50 و فاتورة المية 250»
- **→ life** × 1: «الايجار 700 و غدا 450»

### gk_en
- **→ email** × 1: «write a short email asking for a day off»
- **→ ask:world** × 1: «what's the price of gold today?»

### moneyask
- **→ ask:owed-in** × 2: «who owes me money?» · «مين عليه فلوس ليا؟»
- **→ ask:owed-out** × 2: «عليا كام؟» · «how much do I owe?»

### note
- **→ chat** × 1: «فين المفاتيح؟»

### notmoney
- **→ where** × 2: «the meeting is on the 3rd floor room 250» · «my flight is at 9»
- **→ money** × 1: «the match ended 3 to 1»

### teach
- **→ money-ask** × 1: «when my salary arrives, put 20% in the car fund»

### mission
- **→ pot** × 1: «save 100k by the end of 2027»
