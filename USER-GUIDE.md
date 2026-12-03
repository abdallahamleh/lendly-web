# Lendly User Guide

How to use every function of Lendly, by role. The system runs at https://app-lendly-8e6q.azurewebsites.net, or locally at `http://localhost:4200` (see the READMEs). Payments run in Stripe's sandbox, where no real money is moved, and the Packeta parcel handover is mocked.

## Contents

1. [Roles](#1-roles)
2. [Test data](#2-test-data)
3. [Emails](#3-emails)
4. [Visitor: browsing listings](#4-visitor-browsing-listings)
5. [Account](#5-account)
6. [Customer: renting a tool](#6-customer-renting-a-tool)
7. [Lender: lending tools](#7-lender-lending-tools)
8. [Parcel handover (mocked)](#8-parcel-handover-mocked)
9. [Administrator](#9-administrator)
10. [Deadlines](#10-deadlines)

## 1. Roles

| Role | Who | What they can do |
|---|---|---|
| **Visitor** | Anyone who is not logged in | Search and filter listings, create an account, log in, reset a forgotten password and read the Terms & Privacy page. |
| **Customer** | Every registered user | Everything a visitor can, plus view listings, request and pay for bookings, confirm the handover and the return, review rentals and report problems. |
| **Lender** | A customer who has chosen to become a lender | Everything a customer can, plus set up payouts, publish and manage listings, and answer booking requests. |
| **Administrator** | A user with administrator rights | Everything a customer can, plus resolve flagged bookings and manage users. |

The navigation bar shows *Home*, *My bookings* and *Settings* to every logged-in user, *My listings* to lenders and *Admin* to administrators.

## 2. Test data

Stripe's sandbox pages accept the following test data:

- **Card payment:** card number `4242 4242 4242 4242`, any future expiry date and any three-digit CVC.
- **Payout setup of a lender (Stripe onboarding):** SMS code `000-000`, date of birth `01/01/1901`, address line `address_full_match`, ID number `000000000` and IBAN `CZ65 0800 0000 1920 0014 5399`. If Stripe asks for an identity document, choose its test option. Enter the values exactly: a wrong date of birth cannot be corrected later.

## 3. Emails

Users are notified by email of every account and booking event, usually with a link to the booking. Locally, without a Resend API key, emails are not sent but printed in the API's terminal (prefix `[console-mailer]`), and their links, such as the verification link, can be copied into the browser.

## 4. Visitor: browsing listings

The home page lists the available tools with a photo, the daily price, the area of Brno and the average rating.

1. Enter a text into *Search*, choose one or more categories in *Category* (Power tools, Garden, Cleaning, DIY, Other) and optionally a *Min price* and *Max price* per day.
2. Select **Search**. The results are shown 20 at a time; **Load more** shows the next ones.

Paused, retired and rented-out listings are not shown. Opening a listing requires logging in, after which the visitor returns to it.

## 5. Account

### 5.1 Create an account

1. Select **Log in** in the navigation bar, then **Create an account**.
2. Enter an email address and a password of at least 8 characters, and select **Create account**.
3. Verify the email address with the link sent by email (see 5.3). It is needed for listing, requesting and setting up payouts.

Alternatively, select **Sign in with Google**; such accounts are verified from the start. An email address can belong to only one account.

### 5.2 Onboarding

After the first log-in, every user fills in the one-time onboarding form, *Tell us a bit about you*:

1. Enter the **Full name** (prefilled for Google accounts) and the **Phone number**, starting with `+`, for example `+420 123 456 789`.
2. Optionally check **I also want to lend out my tools** to become a lender (see 7.1).
3. Agree to the **Terms & Privacy**, which open in a new tab, and select **Continue**.

### 5.3 Verify the email address

Open the link in the verification email (valid once, for 24 hours). A new link can be requested in **Settings** with **Resend verification email**.

### 5.4 Log in and log out

Log in with the email address and password or with **Sign in with Google**. A session lasts 7 days; **Log out** ends it.

### 5.5 Reset a forgotten password

1. On the log-in page, select **Forgot your password?**, enter the email address and select **Send reset link**.
2. Open the link in the email (valid for 1 hour), enter a new password and select **Reset password**.

This also logs the user out on all other devices.

### 5.6 Settings

The **Settings** page has these sections:

- **Personal details:** change the full name and the phone number with **Save details**.
- **Password:** shown only for accounts created with an email and a password. Enter the current password and the new one twice, then select **Change password**. This logs the user out on all other devices.
- **Become a lender:** shown to users who are not lenders yet (see 7.1).
- **Payouts** and **Return Z-BOX:** shown to lenders (see 7.1 and 8).
- **Account:** the email address and whether it is verified. **Resend verification email** is shown only while the address is unverified.

## 6. Customer: renting a tool

### 6.1 Request a booking

1. Open a listing from the home page. It shows the details, photos and reviews; if the item is rented out, requesting is disabled.
2. Under **Request to book**, enter the number of **Days**, from 1 to 14. The total price is shown below and must be at least 100 Kč, so cheap items require a minimum number of days.
3. For an in-person listing, optionally choose a **Preferred pickup day**, 2 to 4 days from today, or check **I'll agree the pickup day with the lender over text**. The preferred day is only a hint for the lender. For a parcel listing, choose a Z-BOX instead (see 8).
4. Select **Send request**.

Nothing is paid yet; the lender has 24 hours to answer. A customer cannot request their own item, send a second request for the same item while the first one is pending, or send new requests while 3 of their bookings wait for payment.

### 6.2 Follow the bookings

**My bookings** has a **Renting** section and, for lenders, a **Lending** section, each with four tabs:

| Tab | Bookings |
|---|---|
| Pending | Requests waiting for the lender's answer |
| Upcoming | Accepted bookings waiting for payment, paid bookings before the handover, and parcels on their way |
| Active | Rentals in progress, including items marked as returned |
| Past | Completed, declined and canceled bookings, each with the reason it ended |

Each booking is a card showing its state, its deadline and the available actions.

### 6.3 Pay

After the lender accepts, the card shows *Accepted — pay by* and the deadline (24 hours).

1. Select **Pay now**. The system opens Stripe's checkout page.
2. Enter the card details (see [Test data](#2-test-data)) and complete the payment.
3. Stripe returns the user to My bookings, where the booking shows as paid.

The amount is only **reserved**, and charged at the handover. Both parties now see each other's contact details, and the customer sees the pickup address, to arrange the handover within 5 days (in person). If the customer leaves Stripe Checkout without paying, **Pay now** works again until the deadline.

### 6.4 Receive the tool (in person)

At the handover, both parties confirm it within 10 minutes of each other:

1. The customer selects **I've picked it up**, and the lender selects **I handed it over**, in either order.
2. The first confirmation waits for the other (*Waiting for the lender to confirm*, with the time limit); **Refresh** updates the card. If it lapses, it can be given again.
3. With both confirmations, the amount is charged and the rental starts. The card moves to Active and shows the due date.

### 6.5 Return the tool

1. Optionally, the customer selects **I returned it**. The card then shows *Returned — waiting for the lender*.
2. The lender confirms the return with **I got it back**, which completes the booking and pays out the lender.

Reminders, overdue notices and flags for late returns are listed in [Deadlines](#10-deadlines).

### 6.6 Review the rental

A completed booking shows **Rate this rental** for 14 days: choose 1 to 5 stars, optionally add a comment (up to 500 characters), and **Submit**. A review cannot be edited; it appears on both booking cards and on the listing page.

### 6.7 Cancel a booking

| State | Who can cancel |
|---|---|
| Pending | The customer, with **Cancel booking**. The lender declines instead (see 7.4). |
| Accepted, waiting for payment | Either party |
| Paid, before the handover | Either party |
| From the handover on | Nobody; a problem is reported instead (see 6.8) |

Canceling is free; any reserved amount is released.

### 6.8 Report a problem

From the handover until the return is confirmed, either party can select **Report a problem** (with an optional message of up to 500 characters). The booking is flagged for an administrator.

Until an administrator resolves a flagged booking:

- its card shows *Lendly is looking into this booking*;
- its automatic processing and the payout are suspended;
- its card offers only **Rate this rental** and, if the flag is not a reported problem, **I returned it**.

## 7. Lender: lending tools

### 7.1 Become a lender and set up payouts

1. Check **I also want to lend out my tools** during onboarding, or select **Become a lender** on the Settings page. This cannot be undone.
2. Verify the email address if it is not verified yet (see 5.3).
3. In the **Payouts** section of the Settings page, select **Set up payouts**. The system opens Stripe's onboarding page.
4. Complete the onboarding with the test data from [Test data](#2-test-data).
5. Back in Lendly, the new listing form opens (*Payouts are set up. You can now list tools.*). If the setup is unfinished, **Continue setup** returns to Stripe.

Only lenders with payouts enabled can publish listings and receive requests.

### 7.2 Create a listing

1. Open **My listings** and select **Create listing**.
2. Fill in the form:
   - **Title** and **Description**.
   - **Category**: Power tools, Garden, Cleaning, DIY or Other.
   - **Price (Kč/day)**: a whole number from 8 to 100,000.
   - **Handover method**: *In person*, where the lender meets the customer, which is required for oversized, fuel-powered or bladed tools, or *Fits a Packeta Z-BOX* for items under 60×43×35 cm and 15 kg (see 8).
   - **Location (area in Brno)**: shown publicly.
   - **Pickup address**: optional, in person only; shown to the customer after payment.
3. Select **Create listing**. The listing is published, and the edit page opens.
4. Add up to 5 photos with **Add photo**. JPEG, PNG and WebP files under 10 MB are accepted, and **Delete** removes a photo.

### 7.3 Manage listings

**My listings** shows each listing with its price and status (*Out*, with the due date, while rented).

- **Edit** opens the listing form. Existing bookings keep their price; the handover method is locked while a request is pending or the item is out.
- **Pause** hides the listing from the search, and **Resume** publishes it again.
- **Retire** removes the listing permanently.

Pausing and retiring are not possible while the item is out (from an accepted booking until it ends), and they decline all pending requests.

### 7.4 Answer a booking request

New requests appear under **Lending → Pending** with the number of days, the payout and the 24-hour deadline.

- **Accept**: the customer is asked to pay, all other pending requests for the item are declined, and the item leaves the search.
- **Decline**: the request is rejected.

### 7.5 Hand over the tool and receive the payout

After payment, the lender arranges the handover with the customer's contact details and confirms it with **I handed it over** (see 6.4).

On the return, **I got it back** completes the booking and transfers the payout (the total minus Lendly's 10 % commission) to the lender's Stripe account: *Payout … Kč on its way*. A failed transfer is retried once and then flagged for an administrator (*Payout delayed — Lendly is on it*).

## 8. Parcel handover (mocked)

Listings with the handover method *Fits a Packeta Z-BOX* are handed over through parcel lockers. No real packet is created: each step at a Z-BOX is a **Simulate** button on the booking card, and the booking updates within a minute (reload the page).

**Preparation (lender):** in Settings → **Return Z-BOX**, choose where returned items arrive. Parcel requests cannot be accepted without it.

**Request (customer):** choose the pickup Z-BOX on the listing page. Requesting, accepting and paying work as in sections 6 and 7.

**Drop-off (lender, within 48 hours of payment):** **Download label**, then **Simulate: I dropped it in a Z-BOX**. The booking becomes Handed over and the amount is charged.

**Pickup (customer):** **Simulate: I collected it from the Z-BOX**. The rental starts.

**Return (customer):** **Download label**, then **Simulate: I dropped the return in a Z-BOX**. The booking becomes Returning.

**Return arrival (lender):** **Simulate: the return arrived in my Z-BOX**. The booking is completed and the lender paid out.

A paid parcel booking can be canceled only until the drop-off.

## 9. Administrator

The first administrator is set in the database (see the `lendly-api` README). Administrators see the **Admin** page with two tabs.

### 9.1 Flagged bookings

Lists the flagged bookings with the reason, state, parties, any problem message and any payment error. Bookings are flagged by a reported problem, by the deadlines in section 10, by a parcel not collected or refused, or when a charge, payout or release still fails after an automatic retry. After any steps outside the system (for example contacting the parties), resolve each with:

- **Complete**: completes it and pays out the lender (only if the card was charged).
- **Cancel**: releases any reservation. If the card was already charged, there is no payout and the charge must be refunded manually in the Stripe Dashboard.
- **Clear**: removes the flag. If the cause remains (for example still overdue), it is flagged again within a minute; the card's hint then names the action that closes it.

### 9.2 Users

Lists the users, newest first, searchable by email or name.

- **Block** logs the user out, prevents log-in and hides their listings (open bookings stay for the administrator). **Unblock** reverses it.
- **Promote** / **Demote** grants or revokes administrator rights.

Administrators cannot block or demote themselves, so one always remains.

## 10. Deadlines

Enforced automatically within about a minute; the affected users are notified by email.

| Situation | Deadline | What happens |
|---|---|---|
| A request is not answered | 24 hours after the request | The request is rejected. |
| An accepted booking is not paid | 24 hours after the acceptance | The booking is canceled. |
| A paid booking is not handed over | 5 days after the payment (48 hours for a parcel) | The booking is canceled, and the reservation is released. |
| The first handover confirmation is not answered | 10 minutes | The confirmation lapses and can be given again. |
| A rental longer than one day is due | 1 day before the due date | The customer receives a reminder. |
| A rental is overdue | At the due date | Both parties are notified. |
| A rental is still overdue | 3 days after the due date | The booking is flagged for an administrator. |
| A booking stays Handed over or Returning | 10 days | The booking is flagged for an administrator. |
| A completed booking can be reviewed | 14 days after completion | The review option disappears. |
| Email verification link | 24 hours | The link expires; a new one can be requested in Settings. |
| Password reset link | 1 hour | The link expires; a new one can be requested. |
