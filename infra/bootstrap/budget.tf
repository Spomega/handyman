# Cost guardrail: USD 20 a month. Emails at 80% of actual spend and when the
# month is forecast to pass the budget.
#
# This is the account's existing "My Monthly Cost Budget", imported on
# 13 Dec 2026 (terraform import, block since removed) so the
# account stays within the two free budgets. Credits and refunds are excluded,
# so alerts reflect real usage while the account runs on credits.

resource "aws_budgets_budget" "monthly" {
  name         = "My Monthly Cost Budget"
  budget_type  = "COST"
  limit_amount = format("%.1f", var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"
  metrics      = ["UnblendedCost"]

  # The account's default billing view, as the budget already has.
  billing_view_arn = "arn:aws:billing::${var.aws_account_id}:billingview/primary"

  filter_expression {
    not {
      dimensions {
        key    = "RECORD_TYPE"
        values = ["Credit", "Refund"]
      }
    }
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = var.budget_emails
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = var.budget_emails
  }
}
