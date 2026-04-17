#!/usr/bin/env bash

## =================================================================================================
## Purpose: Configurations for this example, amend variables as needed.
## Script: source.sh
## =================================================================================================

# Receiver's details
RECEIVER_TOKEN="<PASTE_RECEIVER_JWT_HERE>"
RECEIVER_PARTY_ID="holder::1220163a2070cd9cf831721c6a84e19b7727b9825636ea9b09f24229f45a341f7c4b"
RECEIVER_USER_ID="holder"

# Operator details
OPERATOR_PARTY_ID="operator::1220a6f417751797b91ab08423236f8c0d3c53f1ec62ed1afd4602816390b68be8f0"
# You can retrieve the operator party ID from `http://<host>/api/utilities/v0/operator`, e.g.
# - Local:  `curl http://localhost:8080/api/utilities/v0/operator`
# - DevNet: `curl https://api.utilities.digitalasset-dev.com/api/utilities/v0/operator`

# Instrument admin (or registrar) details whose instruments are being preapproved.
INSTRUMENT_ADMIN_PARTY_ID="registrar::1220e71be62943820d0f7ecc365fc498adcd25e1b1fd165f0ae9b65c343230f93579"

# Instrument ids to preapprove (an empty list means all instruments are preapproved)
INSTRUMENT_IDS='[
	"INST"
]'

# JSON API endpoint
# Example (local): HTTP_JSON_API="http://localhost:8001/api/json-api"
# Example (remote): HTTP_JSON_API="https://<your-host>/api/json-api"
HTTP_JSON_API="http://localhost:8001/api/json-api"

# Daml template IDs (package-name qualified)
TRANSFER_PREAPPROVAL_TEMPLATE="#utility-registry-app-v0:Utility.Registry.App.V0.Model.TransferPreapproval:TransferPreapproval"
