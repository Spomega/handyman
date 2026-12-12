# CloudTrail for this account is provided by an existing trail that another
# project (capstone) owns and manages. It is free because it is the account's
# first copy of management events; a second trail would be charged.
#
# Bootstrap does not manage that trail. It reads it, and the plan fails if the
# trail is missing, stopped, or no longer covers every region, so the
# guardrail cannot disappear unnoticed.

data "aws_cloudcontrolapi_resource" "account_trail" {
  provider = aws.us_east_1

  type_name  = "AWS::CloudTrail::Trail"
  identifier = var.account_trail_name

  lifecycle {
    postcondition {
      condition = alltrue([
        jsondecode(self.properties).IsLogging,
        jsondecode(self.properties).IsMultiRegionTrail,
        jsondecode(self.properties).IncludeGlobalServiceEvents,
      ])
      error_message = "CloudTrail trail ${var.account_trail_name} must be logging, multi-region and include global service events. Check it in the AWS console (us-east-1)."
    }
  }
}
