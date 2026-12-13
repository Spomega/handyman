# Single-table design (architecture section 5.3). Every item has PK and SK.
# Item types reuse the generic GSI key attributes for their own access
# patterns, for example GSI1 for "jobs by client and date".

locals {
  gsis = [for n in range(1, var.global_secondary_index_count + 1) : "GSI${n}"]
}

resource "aws_dynamodb_table" "main" {
  name                        = var.name
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "PK"
  range_key                   = "SK"
  deletion_protection_enabled = var.deletion_protection

  stream_enabled   = true
  stream_view_type = "NEW_AND_OLD_IMAGES"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  dynamic "attribute" {
    for_each = flatten([for gsi in local.gsis : ["${gsi}PK", "${gsi}SK"]])

    content {
      name = attribute.value
      type = "S"
    }
  }

  dynamic "global_secondary_index" {
    for_each = local.gsis

    content {
      name            = global_secondary_index.value
      projection_type = "ALL"

      key_schema {
        attribute_name = "${global_secondary_index.value}PK"
        key_type       = "HASH"
      }

      key_schema {
        attribute_name = "${global_secondary_index.value}SK"
        key_type       = "RANGE"
      }
    }
  }

  # Items with an expiresAt (epoch seconds) are deleted automatically, for
  # example WebSocket connections and one-time codes.
  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }

  point_in_time_recovery {
    enabled = true
  }

  server_side_encryption {
    enabled = false # false = AWS owned key: encrypted, and free
  }
}
