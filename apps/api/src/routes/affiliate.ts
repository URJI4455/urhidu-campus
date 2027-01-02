import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { requireAuth } from "../auth.js";
import { query, transaction } from "../db.js";
import { audit } from "../audit.js";

const admin = { preHandler: requireAuth({ permission: "affiliate.manage" }) };
const METHODS = new Set(["telebirr", "cbe", "cbebirr", "coopay", "kaafi"]);
const bad = (reply: any, status: number, code: string, message: string) =>
  reply.code(status).send({ error: { code, message } });
const uuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

async function makeAffiliate(client: any, userId: string) {
  await client.query(
    `INSERT INTO affiliate_accounts(user_id,referral_code)
     VALUES($1,'AFF-' || upper(substr(encode($2::bytea,'hex'),1,10)))
     ON CONFLICT(user_id) DO NOTHING`,
    [userId, randomBytes(5)],
  );
  return (
    await client.query(
      "SELECT user_id,referral_code,status,created_at FROM affiliate_accounts WHERE user_id=$1",
      [userId],
    )
  ).rows[0];
}

export function registerAffiliateRoutes(app: FastifyInstance) {
  app.get(
    "/api/v1/me/affiliate",
    { preHandler: requireAuth({ verified: true }) },
    async (req) =>
      transaction(async (client) => {
        const affiliate = await makeAffiliate(client, req.actor!.id);
        const [settings, totals, ledger, referrals, withdrawals, payout, paid] =
          await Promise.all([
            client.query("SELECT active,commission_hundredths,minimum_withdrawal_hundredths,payout_methods FROM affiliate_program_settings WHERE id=true"),
            client.query(
              `SELECT count(*)::int AS registered,
                      count(*) FILTER(WHERE verified_at IS NOT NULL)::int AS verified
               FROM affiliate_referrals WHERE affiliate_user_id=$1`,
              [req.actor!.id],
            ),
            client.query(
              "SELECT * FROM affiliate_wallet_ledger WHERE affiliate_user_id=$1 ORDER BY created_at DESC LIMIT 100",
              [req.actor!.id],
            ),
            client.query(
              `SELECT r.referred_user_id,r.registered_at,r.verified_at,r.commission_hundredths,
                      r.commission_rate_hundredths,u.username_display
               FROM affiliate_referrals r JOIN users u ON u.id=r.referred_user_id
               WHERE r.affiliate_user_id=$1 ORDER BY r.registered_at DESC LIMIT 200`,
              [req.actor!.id],
            ),
            client.query(
              "SELECT id,amount_hundredths,payout_method,status,payment_reference,admin_note,created_at,updated_at FROM affiliate_withdrawals WHERE affiliate_user_id=$1 ORDER BY created_at DESC LIMIT 100",
              [req.actor!.id],
            ),
            client.query(
              "SELECT payout_method,account_holder_name,account_number,updated_at FROM affiliate_payout_profiles WHERE affiliate_user_id=$1",
              [req.actor!.id],
            ),
            client.query(
              "SELECT COALESCE(sum(amount_hundredths),0)::bigint AS amount FROM affiliate_withdrawals WHERE affiliate_user_id=$1 AND status='paid'",
              [req.actor!.id],
            ),
          ]);
        const entries = ledger.rows as Array<{amount_hundredths:number}>;
        const balance = entries.reduce((sum,row)=>sum+Number(row.amount_hundredths),0);
        return {
          affiliate,
          settings: settings.rows[0],
          balance_hundredths: balance,
          totals: totals.rows[0],
          pending_hundredths: settings.rows[0].active
            ? Number(totals.rows[0].registered-totals.rows[0].verified)*Number(settings.rows[0].commission_hundredths)
            : 0,
          paid_hundredths: Number(paid.rows[0].amount),
          ledger: ledger.rows,
          referrals: referrals.rows,
          withdrawals: withdrawals.rows,
          payout: payout.rows[0] ?? null,
        };
      }),
  );

  app.put(
    "/api/v1/me/affiliate/payout",
    { preHandler: requireAuth({ verified: true }) },
    async (req, reply) => {
      const b=req.body as any;
      const payoutMethod=String(b?.payoutMethod ?? "");
      const accountHolderName=String(b?.accountHolderName ?? "").trim();
      const accountNumber=String(b?.accountNumber ?? "").trim();
      if(!METHODS.has(payoutMethod)||!accountHolderName||accountHolderName.length>120||
        accountNumber.length<4||accountNumber.length>80)
        return bad(reply,400,"INVALID_PAYOUT","Enter a supported payout method, account holder and account number.");
      return transaction(async client=>{
        const account=await makeAffiliate(client,req.actor!.id);
        const settings=(await client.query("SELECT active,payout_methods FROM affiliate_program_settings WHERE id=true FOR UPDATE")).rows[0];
        if(!settings.active||account.status!=="active")return bad(reply,403,"AFFILIATE_UNAVAILABLE","Affiliate payouts are unavailable for this account.");
        if(!settings.payout_methods.includes(payoutMethod))return bad(reply,400,"METHOD_UNAVAILABLE","Choose an available payout method.");
        await client.query(
          `INSERT INTO affiliate_payout_profiles(affiliate_user_id,payout_method,account_holder_name,account_number)
           VALUES($1,$2,$3,$4) ON CONFLICT(affiliate_user_id) DO UPDATE SET
             payout_method=EXCLUDED.payout_method,account_holder_name=EXCLUDED.account_holder_name,
             account_number=EXCLUDED.account_number,updated_at=now()`,
          [req.actor!.id,payoutMethod,accountHolderName,accountNumber]);
        return reply.code(200).send({ok:true});
      });
    },
  );

  app.post(
    "/api/v1/me/affiliate/withdrawals",
    { preHandler: requireAuth({ verified: true }) },
    async (req, reply) => {
      const amount=Number((req.body as any)?.amountHundredths);
      if(!Number.isSafeInteger(amount)||amount<=0)return bad(reply,400,"INVALID_AMOUNT","Enter a valid withdrawal amount.");
      return transaction(async client=>{
        const account=await makeAffiliate(client,req.actor!.id);
        const settings=(await client.query(
          "SELECT active,minimum_withdrawal_hundredths,payout_methods FROM affiliate_program_settings WHERE id=true FOR UPDATE",
        )).rows[0];
        if(!settings.active||account.status!=="active")return bad(reply,403,"AFFILIATE_UNAVAILABLE","Withdrawals are unavailable for this account.");
        const payout=(await client.query("SELECT * FROM affiliate_payout_profiles WHERE affiliate_user_id=$1 FOR UPDATE",[req.actor!.id])).rows[0];
        if(!payout||!settings.payout_methods.includes(payout.payout_method))return bad(reply,409,"PAYOUT_REQUIRED","Save valid payout details first.");
        if(amount<Number(settings.minimum_withdrawal_hundredths))return bad(reply,400,"BELOW_MINIMUM",`Minimum withdrawal is ${(Number(settings.minimum_withdrawal_hundredths)/100).toFixed(2)} ETB.`);
        const ledger=await client.query("SELECT COALESCE(sum(amount_hundredths),0)::bigint AS balance FROM affiliate_wallet_ledger WHERE affiliate_user_id=$1",[req.actor!.id]);
        if(amount>Number(ledger.rows[0].balance))return bad(reply,409,"INSUFFICIENT_BALANCE","The requested amount exceeds your available balance.");
        const withdrawal=(await client.query(
          `INSERT INTO affiliate_withdrawals(affiliate_user_id,amount_hundredths,payout_method,account_holder_name,account_number)
           VALUES($1,$2,$3,$4,$5) RETURNING *`,
          [req.actor!.id,amount,payout.payout_method,payout.account_holder_name,payout.account_number])).rows[0];
        await client.query(
          `INSERT INTO affiliate_wallet_ledger(affiliate_user_id,entry_type,amount_hundredths,withdrawal_id,description)
           VALUES($1,'withdrawal_reserve',$2,$3,'Withdrawal requested')`,
          [req.actor!.id,-amount,withdrawal.id]);
        return reply.code(201).send({withdrawal});
      });
    },
  );

  app.get("/api/v1/admin/affiliates",admin,async()=>{
    const [settings,accounts,withdrawals]=await Promise.all([
      query("SELECT * FROM affiliate_program_settings WHERE id=true"),
      query(
         `SELECT a.user_id,a.referral_code,a.status,a.created_at,u.username_display,u.email,
           COALESCE(r.referrals,0)::int AS referrals,
           COALESCE(r.verified,0)::int AS verified,
           COALESCE(l.balance_hundredths,0)::bigint AS balance_hundredths
         FROM affiliate_accounts a JOIN users u ON u.id=a.user_id
         LEFT JOIN (SELECT affiliate_user_id,count(*) AS referrals,
                    count(*) FILTER(WHERE verified_at IS NOT NULL) AS verified
                    FROM affiliate_referrals GROUP BY affiliate_user_id) r ON r.affiliate_user_id=a.user_id
         LEFT JOIN (SELECT affiliate_user_id,sum(amount_hundredths) AS balance_hundredths
                    FROM affiliate_wallet_ledger GROUP BY affiliate_user_id) l ON l.affiliate_user_id=a.user_id
         ORDER BY a.created_at DESC`,
      ),
      query(
        `SELECT w.*,u.username_display FROM affiliate_withdrawals w
         JOIN users u ON u.id=w.affiliate_user_id ORDER BY w.created_at DESC LIMIT 500`,
      ),
    ]);
    return {settings:settings.rows[0],accounts:accounts.rows,withdrawals:withdrawals.rows};
  });

  app.put("/api/v1/admin/affiliates/settings",admin,async(req,reply)=>{
    const b=req.body as any;
    const commission=Number(b?.commissionHundredths),minimum=Number(b?.minimumWithdrawalHundredths);
    const methods: string[]=Array.isArray(b?.payoutMethods)?Array.from(new Set<string>((b.payoutMethods as unknown[]).map((value)=>String(value)))):[];
    if(typeof b?.active!=="boolean"||!Number.isSafeInteger(commission)||commission<0||
      !Number.isSafeInteger(minimum)||minimum<0||!methods.length||methods.some((m:string)=>!METHODS.has(m)))
      return bad(reply,400,"INVALID_SETTINGS","Set valid amounts and at least one supported payout method.");
    if(b.active&&(commission<=0||minimum<=0))
      return bad(reply,400,"INVALID_SETTINGS","Set a commission and minimum withdrawal above zero before activating the program.");
    const settings=(await query(
      `UPDATE affiliate_program_settings SET active=$1,commission_hundredths=$2,
       minimum_withdrawal_hundredths=$3,payout_methods=$4,updated_by=$5,updated_at=now()
       WHERE id=true RETURNING *`,
      [b.active,commission,minimum,methods,req.actor!.id])).rows[0];
    await audit(req.actor!.id,"affiliate.settings.updated","affiliate_program","settings","affiliate");
    return {settings};
  });

  app.patch("/api/v1/admin/affiliates/:id/status",admin,async(req,reply)=>{
    const id=String((req.params as any).id),status=String((req.body as any)?.status);
    if(!uuid(id)||!["active","suspended"].includes(status))return bad(reply,400,"INVALID_STATUS","Choose Active or Suspended.");
    const result=await query("UPDATE affiliate_accounts SET status=$1,updated_at=now() WHERE user_id=$2 RETURNING user_id,status",[status,id]);
    if(!result.rowCount)return bad(reply,404,"AFFILIATE_NOT_FOUND","Affiliate not found.");
    await audit(req.actor!.id,"affiliate.status.updated","affiliate_account",id,"affiliate",status);
    return {affiliate:result.rows[0]};
  });

  app.patch("/api/v1/admin/affiliates/withdrawals/:id",admin,async(req,reply)=>{
    const id=String((req.params as any).id),status=String((req.body as any)?.status);
    const paymentReference=String((req.body as any)?.paymentReference??"").trim().slice(0,200);
    const adminNote=String((req.body as any)?.adminNote??"").trim().slice(0,500);
    if(!uuid(id)||!["processing","paid","rejected"].includes(status))return bad(reply,400,"INVALID_STATUS","Choose a valid withdrawal status.");
    if(status==="paid"&&!paymentReference)return bad(reply,400,"PAYMENT_REFERENCE_REQUIRED","Add the payout transaction reference.");
    const result=await transaction(async client=>{
      const withdrawal=(await client.query("SELECT * FROM affiliate_withdrawals WHERE id=$1 FOR UPDATE",[id])).rows[0];
      if(!withdrawal)return null;
      if(["paid","rejected"].includes(withdrawal.status))return {error:"This withdrawal is already closed."};
      if(status==="processing"&&withdrawal.status==="requested"){
        const updated=(await client.query(
          "UPDATE affiliate_withdrawals SET status='processing',processed_by=$1,admin_note=$2,updated_at=now() WHERE id=$3 RETURNING *",
          [req.actor!.id,adminNote,id])).rows[0];
        return {withdrawal:updated};
      }
      if(status==="paid"&&withdrawal.status==="requested")return {error:"Mark the request as processing before recording payment."};
      if(status==="rejected"){
        await client.query(
          `INSERT INTO affiliate_wallet_ledger(affiliate_user_id,entry_type,amount_hundredths,withdrawal_id,description)
           VALUES($1,'withdrawal_release',$2,$3,'Withdrawal rejected and balance released')
           ON CONFLICT(withdrawal_id) WHERE entry_type='withdrawal_release' DO NOTHING`,
          [withdrawal.affiliate_user_id,withdrawal.amount_hundredths,id]);
      }
      const updated=(await client.query(
        `UPDATE affiliate_withdrawals SET status=$1,payment_reference=$2,admin_note=$3,
         processed_by=$4,processed_at=now(),updated_at=now() WHERE id=$5 RETURNING *`,
        [status,paymentReference||null,adminNote,req.actor!.id,id])).rows[0];
      return {withdrawal:updated};
    });
    if(!result)return bad(reply,404,"WITHDRAWAL_NOT_FOUND","Withdrawal not found.");
    if("error" in result)return bad(reply,409,"WITHDRAWAL_CLOSED",String(result.error??"Withdrawal is closed."));
    await audit(req.actor!.id,`affiliate.withdrawal.${status}`,"affiliate_withdrawal",id,"affiliate");
    return result;
  });
}

