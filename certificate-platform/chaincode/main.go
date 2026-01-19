/*
 * SPDX-License-Identifier: Apache-2.0
 * Enterprise Certificate/Document Management & Verification Platform
 * NFT Implementation for Hyperledger Fabric
 * Supports both Transferable and Non-Transferable (Soulbound) NFTs
 */

package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/hyperledger/fabric-chaincode-go/shim"
	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// SmartContract provides functions for managing certificates and NFTs
type SmartContract struct {
	contractapi.Contract
}

// ============== Data Structures ==============

// Counter stores sequential counters for ID generation
type Counter struct {
	DocType string `json:"docType"`
	Name    string `json:"name"`
	Value   int    `json:"value"`
}

// Certificate represents the source of truth for a certificate/document
type Certificate struct {
	DocType       string                 `json:"docType"`
	CertificateID string                 `json:"certificateId"`
	Type          string                 `json:"type"`       // DEGREE, COURSE, EVENT, PROPERTY, CONTRACT, LEGAL, OTHER
	CustomType    string                 `json:"customType"` // Custom type when Type is OTHER
	Title         string                 `json:"title"`
	Description   string                 `json:"description"`
	Issuer        IssuerInfo             `json:"issuer"`
	Recipient     RecipientInfo          `json:"recipient"`
	IssuedAt      string                 `json:"issuedAt"`
	Metadata      map[string]interface{} `json:"metadata"`
	DocumentHash  string                 `json:"documentHash"`
	Status        string                 `json:"status"` // ACTIVE, REVOKED
	CreatedBy     string                 `json:"createdBy"`
	TxID          string                 `json:"txId"`
	TemplateID    string                 `json:"templateId,omitempty" metadata:",optional"`
}

// IssuerInfo contains issuer organization details
type IssuerInfo struct {
	IssuerID         string `json:"issuerId"`
	Name             string `json:"name"`
	OrganizationName string `json:"organizationName"`
	MSPID            string `json:"mspId"`
}

// RecipientInfo contains certificate recipient details
type RecipientInfo struct {
	RecipientID string `json:"recipientId"`
	Name        string `json:"name"`
	Email       string `json:"email"`
}

// NFT represents a token linked to a certificate (can be transferable or non-transferable)
type NFT struct {
	DocType        string      `json:"docType"`
	TokenID        string      `json:"tokenId"`
	CertificateID  string      `json:"certificateId"`
	OwnerID        string      `json:"ownerId"`
	OwnerName      string      `json:"ownerName"`
	OriginalOwner  OwnerInfo   `json:"originalOwner"`  // First owner (recipient)
	CurrentOwner   OwnerInfo   `json:"currentOwner"`   // Current owner
	PreviousOwners []OwnerInfo `json:"previousOwners"` // History of all previous owners
	Image          string      `json:"image"`          // IPFS CID
	Transferable   bool        `json:"transferable"`   // true = transferable, false = soulbound
	Status         string      `json:"status"`         // ACTIVE, INVALID
	MintedAt       string      `json:"mintedAt"`
	MintedBy       string      `json:"mintedBy"`
	TxID           string      `json:"txId"`
	TransferCount  int         `json:"transferCount"`
	LastTransferAt string      `json:"lastTransferAt,omitempty" metadata:",optional"`
	TransferTxIDs  []string    `json:"transferTxIds"` // All transaction IDs related to this NFT
}

// OwnerInfo contains owner details for tracking
type OwnerInfo struct {
	OwnerID      string `json:"ownerId"`
	OwnerName    string `json:"ownerName"`
	OwnedAt      string `json:"ownedAt"`
	TransferTxID string `json:"transferTxId,omitempty" metadata:",optional"`
}

// TransferRecord represents a single transfer event
type TransferRecord struct {
	DocType       string `json:"docType"`
	RecordID      string `json:"recordId"`
	TokenID       string `json:"tokenId"`
	FromOwnerID   string `json:"fromOwnerId"`
	FromOwnerName string `json:"fromOwnerName"`
	ToOwnerID     string `json:"toOwnerId"`
	ToOwnerName   string `json:"toOwnerName"`
	TransferAt    string `json:"transferAt"`
	TxID          string `json:"txId"`
}

// Organization represents an issuing organization
type Organization struct {
	DocType   string `json:"docType"`
	OrgID     string `json:"orgId"`
	Name      string `json:"name"`
	MSPID     string `json:"mspId"`
	Type      string `json:"type"` // UNIVERSITY, COMPANY, TRAINING_CENTER, GOVERNMENT, OTHER
	Country   string `json:"country"`
	Website   string `json:"website"`
	LogoURI   string `json:"logoUri"`
	IsActive  bool   `json:"isActive"`
	CreatedAt string `json:"createdAt"`
	CreatedBy string `json:"createdBy"`
}

// User represents a system user with Fabric identity
type User struct {
	DocType   string `json:"docType"`
	UserID    string `json:"userId"`
	Name      string `json:"name"`
	Email     string `json:"email"`
	Role      string `json:"role"` // ADMIN, ISSUER, OWNER
	OrgID     string `json:"orgId"`
	MSPID     string `json:"mspId"`
	IsActive  bool   `json:"isActive"`
	CreatedAt string `json:"createdAt"`
	CreatedBy string `json:"createdBy"`
}

// Template represents a certificate template
type Template struct {
	DocType     string   `json:"docType"`
	TemplateID  string   `json:"templateId"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	OrgID       string   `json:"orgId"`
	SvgURI      string   `json:"svgUri"`    // IPFS CID for SVG template
	Fields      []string `json:"fields"`    // Dynamic fields like NAME, TITLE, DATE
	IsDefault   bool     `json:"isDefault"` // True for system default template
	IsActive    bool     `json:"isActive"`
	CreatedAt   string   `json:"createdAt"`
	CreatedBy   string   `json:"createdBy"`
}

// VerificationResult represents the outcome of certificate verification
type VerificationResult struct {
	Valid       bool         `json:"valid"`
	Certificate *Certificate `json:"certificate,omitempty"`
	NFT         *NFT         `json:"nft,omitempty"`
	Message     string       `json:"message"`
	VerifiedAt  string       `json:"verifiedAt"`
}

// NFTHistory represents the complete history of an NFT
type NFTHistory struct {
	NFT               *NFT                     `json:"nft"`
	TransferRecords   []TransferRecord         `json:"transferRecords"`
	BlockchainHistory []map[string]interface{} `json:"blockchainHistory"`
}

// PaginatedResult for paginated queries
type PaginatedResult struct {
	Records    interface{} `json:"records"`
	TotalCount int         `json:"totalCount"`
	PageSize   int         `json:"pageSize"`
	Bookmark   string      `json:"bookmark"`
	HasMore    bool        `json:"hasMore"`
}

// ============== Helper Functions ==============

// generateRandomSuffix generates a random 4-character hexadecimal suffix
func generateRandomSuffix() (string, error) {
	bytes := make([]byte, 2)
	_, err := rand.Read(bytes)
	if err != nil {
		return "", err
	}
	return strings.ToUpper(hex.EncodeToString(bytes)), nil
}

// getClientIdentity extracts the client identity from the transaction context
func (s *SmartContract) getClientIdentity(ctx contractapi.TransactionContextInterface) (string, string, error) {
	clientID, err := ctx.GetClientIdentity().GetID()
	if err != nil {
		return "", "", fmt.Errorf("failed to get client identity: %v", err)
	}

	mspID, err := ctx.GetClientIdentity().GetMSPID()
	if err != nil {
		return "", "", fmt.Errorf("failed to get MSP ID: %v", err)
	}

	return clientID, mspID, nil
}

// getTypeCode returns a short code for the certificate type
func getTypeCode(certType string) string {
	codes := map[string]string{
		"DEGREE":        "DEG",
		"COURSE":        "CRS",
		"EVENT":         "EVT",
		"PARTICIPATION": "PRT",
		"PROPERTY":      "PRP",
		"CONTRACT":      "CNT",
		"LEGAL":         "LGL",
		"IDENTITY":      "IDT",
		"OTHER":         "OTH",
	}
	if code, ok := codes[strings.ToUpper(certType)]; ok {
		return code
	}
	return "OTH"
}

// ============== Counter Functions for Sequential IDs ==============

// GetNextId gets the next ID with random suffix for a given type
func (s *SmartContract) GetNextId(ctx contractapi.TransactionContextInterface, idType string, certType string) (string, error) {
	// Generate random suffix
	randomSuffix, err := generateRandomSuffix()
	if err != nil {
		return "", fmt.Errorf("failed to generate random suffix: %v", err)
	}

	// Generate ID based on type with random suffix
	typeCode := getTypeCode(certType)
	var id string

	switch idType {
	case "CERT":
		id = fmt.Sprintf("CERT-%s-%s", typeCode, randomSuffix)
	case "NFT":
		id = fmt.Sprintf("NFT-%s-%s", typeCode, randomSuffix)
	default:
		id = fmt.Sprintf("%s-%s-%s", idType, typeCode, randomSuffix)
	}

	return id, nil
}

// GetCurrentCounter returns the current counter value without incrementing
func (s *SmartContract) GetCurrentCounter(ctx contractapi.TransactionContextInterface, idType string, certType string) (int, error) {
	counterKey := fmt.Sprintf("COUNTER_%s_%s", idType, certType)

	counterBytes, err := ctx.GetStub().GetState(counterKey)
	if err != nil {
		return 0, fmt.Errorf("failed to read counter: %v", err)
	}

	if counterBytes == nil {
		return 0, nil
	}

	var counter Counter
	err = json.Unmarshal(counterBytes, &counter)
	if err != nil {
		return 0, fmt.Errorf("failed to unmarshal counter: %v", err)
	}

	return counter.Value, nil
}

// ============== Organization Functions ==============

// CreateOrganization creates a new organization
func (s *SmartContract) CreateOrganization(ctx contractapi.TransactionContextInterface, orgJSON string) error {
	clientID, mspID, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	var org Organization
	err = json.Unmarshal([]byte(orgJSON), &org)
	if err != nil {
		return fmt.Errorf("failed to parse organization JSON: %v", err)
	}

	existingOrg, err := ctx.GetStub().GetState("ORG_" + org.OrgID)
	if err != nil {
		return fmt.Errorf("failed to read from world state: %v", err)
	}
	if existingOrg != nil {
		return fmt.Errorf("organization %s already exists", org.OrgID)
	}

	org.DocType = "organization"
	org.MSPID = mspID
	org.CreatedAt = time.Now().UTC().Format(time.RFC3339)
	org.CreatedBy = clientID
	org.IsActive = true

	orgBytes, err := json.Marshal(org)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState("ORG_"+org.OrgID, orgBytes)
}

// GetOrganization retrieves an organization by ID
func (s *SmartContract) GetOrganization(ctx contractapi.TransactionContextInterface, orgID string) (*Organization, error) {
	orgBytes, err := ctx.GetStub().GetState("ORG_" + orgID)
	if err != nil {
		return nil, fmt.Errorf("failed to read organization: %v", err)
	}
	if orgBytes == nil {
		return nil, fmt.Errorf("organization %s does not exist", orgID)
	}

	var org Organization
	err = json.Unmarshal(orgBytes, &org)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal organization: %v", err)
	}

	return &org, nil
}

// GetAllOrganizations retrieves all organizations
func (s *SmartContract) GetAllOrganizations(ctx contractapi.TransactionContextInterface) ([]*Organization, error) {
	queryString := `{"selector":{"docType":"organization"}}`

	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, fmt.Errorf("failed to query organizations: %v", err)
	}
	defer resultsIterator.Close()

	var organizations []*Organization
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var org Organization
		err = json.Unmarshal(queryResponse.Value, &org)
		if err != nil {
			continue
		}
		organizations = append(organizations, &org)
	}

	return organizations, nil
}

// ============== User Functions ==============

// CreateUser creates a new user in the system
func (s *SmartContract) CreateUser(ctx contractapi.TransactionContextInterface, userJSON string) error {
	clientID, mspID, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	var user User
	err = json.Unmarshal([]byte(userJSON), &user)
	if err != nil {
		return fmt.Errorf("failed to parse user JSON: %v", err)
	}

	existingUser, err := ctx.GetStub().GetState("USER_" + user.UserID)
	if err != nil {
		return fmt.Errorf("failed to read from world state: %v", err)
	}
	if existingUser != nil {
		return fmt.Errorf("user %s already exists", user.UserID)
	}

	user.DocType = "user"
	user.MSPID = mspID
	user.CreatedAt = time.Now().UTC().Format(time.RFC3339)
	user.CreatedBy = clientID
	user.IsActive = true

	userBytes, err := json.Marshal(user)
	if err != nil {
		return err
	}

	compositeKey, err := ctx.GetStub().CreateCompositeKey("UserOrg", []string{user.OrgID, user.UserID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(compositeKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store composite key: %v", err)
	}

	return ctx.GetStub().PutState("USER_"+user.UserID, userBytes)
}

// GetUser retrieves a user by ID
func (s *SmartContract) GetUser(ctx contractapi.TransactionContextInterface, userID string) (*User, error) {
	userBytes, err := ctx.GetStub().GetState("USER_" + userID)
	if err != nil {
		return nil, fmt.Errorf("failed to read user: %v", err)
	}
	if userBytes == nil {
		return nil, fmt.Errorf("user %s does not exist", userID)
	}

	var user User
	err = json.Unmarshal(userBytes, &user)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal user: %v", err)
	}

	return &user, nil
}

// GetUserByEmail retrieves a user by email
func (s *SmartContract) GetUserByEmail(ctx contractapi.TransactionContextInterface, email string) (*User, error) {
	queryString := fmt.Sprintf(`{"selector":{"docType":"user","email":"%s"}}`, email)

	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, fmt.Errorf("failed to query user: %v", err)
	}
	defer resultsIterator.Close()

	if resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var user User
		err = json.Unmarshal(queryResponse.Value, &user)
		if err != nil {
			return nil, fmt.Errorf("failed to unmarshal user: %v", err)
		}
		return &user, nil
	}

	return nil, fmt.Errorf("user with email %s not found", email)
}

// GetUsersByOrg retrieves all users for an organization
func (s *SmartContract) GetUsersByOrg(ctx contractapi.TransactionContextInterface, orgID string) ([]*User, error) {
	queryString := fmt.Sprintf(`{"selector":{"docType":"user","orgId":"%s"}}`, orgID)

	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, fmt.Errorf("failed to query users: %v", err)
	}
	defer resultsIterator.Close()

	var users []*User
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var user User
		err = json.Unmarshal(queryResponse.Value, &user)
		if err != nil {
			continue
		}
		users = append(users, &user)
	}

	return users, nil
}

// UpdateUserStatus activates or deactivates a user
func (s *SmartContract) UpdateUserStatus(ctx contractapi.TransactionContextInterface, userID string, isActive bool) error {
	user, err := s.GetUser(ctx, userID)
	if err != nil {
		return err
	}

	user.IsActive = isActive

	userBytes, err := json.Marshal(user)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState("USER_"+userID, userBytes)
}

// ============== Template Functions ==============

// CreateTemplate creates a new certificate template
func (s *SmartContract) CreateTemplate(ctx contractapi.TransactionContextInterface, templateJSON string) error {
	clientID, _, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	var template Template
	err = json.Unmarshal([]byte(templateJSON), &template)
	if err != nil {
		return fmt.Errorf("failed to parse template JSON: %v", err)
	}

	existingTemplate, err := ctx.GetStub().GetState("TEMPLATE_" + template.TemplateID)
	if err != nil {
		return fmt.Errorf("failed to read from world state: %v", err)
	}
	if existingTemplate != nil {
		return fmt.Errorf("template %s already exists", template.TemplateID)
	}

	template.DocType = "template"
	template.CreatedAt = time.Now().UTC().Format(time.RFC3339)
	template.CreatedBy = clientID
	template.IsActive = true

	templateBytes, err := json.Marshal(template)
	if err != nil {
		return err
	}

	compositeKey, err := ctx.GetStub().CreateCompositeKey("TemplateOrg", []string{template.OrgID, template.TemplateID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(compositeKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store composite key: %v", err)
	}

	return ctx.GetStub().PutState("TEMPLATE_"+template.TemplateID, templateBytes)
}

// GetTemplate retrieves a template by ID
func (s *SmartContract) GetTemplate(ctx contractapi.TransactionContextInterface, templateID string) (*Template, error) {
	templateBytes, err := ctx.GetStub().GetState("TEMPLATE_" + templateID)
	if err != nil {
		return nil, fmt.Errorf("failed to read template: %v", err)
	}
	if templateBytes == nil {
		return nil, fmt.Errorf("template %s does not exist", templateID)
	}

	var template Template
	err = json.Unmarshal(templateBytes, &template)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal template: %v", err)
	}

	return &template, nil
}

// GetTemplatesByOrg retrieves all templates for an organization
func (s *SmartContract) GetTemplatesByOrg(ctx contractapi.TransactionContextInterface, orgID string) ([]*Template, error) {
	queryString := fmt.Sprintf(`{"selector":{"docType":"template","orgId":"%s"}}`, orgID)

	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, fmt.Errorf("failed to query templates: %v", err)
	}
	defer resultsIterator.Close()

	var templates []*Template
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var template Template
		err = json.Unmarshal(queryResponse.Value, &template)
		if err != nil {
			continue
		}
		templates = append(templates, &template)
	}

	return templates, nil
}

// ============== Certificate Functions ==============

// CreateCertificate issues a new certificate and mints an NFT
func (s *SmartContract) CreateCertificate(ctx contractapi.TransactionContextInterface, certificateJSON string, nftJSON string) error {
	clientID, mspID, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	var certificate Certificate
	err = json.Unmarshal([]byte(certificateJSON), &certificate)
	if err != nil {
		return fmt.Errorf("failed to parse certificate JSON: %v", err)
	}

	var nft NFT
	err = json.Unmarshal([]byte(nftJSON), &nft)
	if err != nil {
		return fmt.Errorf("failed to parse NFT JSON: %v", err)
	}

	// Check if certificate already exists
	existingCert, err := ctx.GetStub().GetState("CERT_" + certificate.CertificateID)
	if err != nil {
		return fmt.Errorf("failed to read from world state: %v", err)
	}
	if existingCert != nil {
		return fmt.Errorf("certificate %s already exists", certificate.CertificateID)
	}

	// Check if NFT already exists
	existingNFT, err := ctx.GetStub().GetState("NFT_" + nft.TokenID)
	if err != nil {
		return fmt.Errorf("failed to read from world state: %v", err)
	}
	if existingNFT != nil {
		return fmt.Errorf("NFT %s already exists", nft.TokenID)
	}

	if nft.CertificateID != certificate.CertificateID {
		return fmt.Errorf("NFT certificateId does not match certificate ID")
	}

	// Get transaction timestamp
	txTimestamp, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return fmt.Errorf("failed to get transaction timestamp: %v", err)
	}
	timestamp := time.Unix(txTimestamp.Seconds, int64(txTimestamp.Nanos)).UTC().Format(time.RFC3339)
	txID := ctx.GetStub().GetTxID()

	// Set certificate metadata
	certificate.DocType = "certificate"
	certificate.Status = "ACTIVE"
	certificate.IssuedAt = timestamp
	certificate.CreatedBy = clientID
	certificate.TxID = txID
	certificate.Issuer.MSPID = mspID

	// Set NFT metadata with ownership tracking
	nft.DocType = "nft"
	nft.Status = "ACTIVE"
	nft.MintedAt = timestamp
	nft.MintedBy = clientID
	nft.TxID = txID
	nft.TransferCount = 0
	nft.TransferTxIDs = []string{txID}

	// Initialize ownership tracking
	nft.OriginalOwner = OwnerInfo{
		OwnerID:      nft.OwnerID,
		OwnerName:    nft.OwnerName,
		OwnedAt:      timestamp,
		TransferTxID: txID,
	}
	nft.CurrentOwner = nft.OriginalOwner
	nft.PreviousOwners = []OwnerInfo{}

	// Store certificate
	certBytes, err := json.Marshal(certificate)
	if err != nil {
		return err
	}
	err = ctx.GetStub().PutState("CERT_"+certificate.CertificateID, certBytes)
	if err != nil {
		return fmt.Errorf("failed to store certificate: %v", err)
	}

	// Store NFT
	nftBytes, err := json.Marshal(nft)
	if err != nil {
		return err
	}
	err = ctx.GetStub().PutState("NFT_"+nft.TokenID, nftBytes)
	if err != nil {
		return fmt.Errorf("failed to store NFT: %v", err)
	}

	// Create composite keys for efficient querying

	// Certificate by owner
	ownerCertKey, err := ctx.GetStub().CreateCompositeKey("OwnerCert", []string{nft.OwnerID, certificate.CertificateID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(ownerCertKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store owner cert index: %v", err)
	}

	// NFT by owner
	ownerNFTKey, err := ctx.GetStub().CreateCompositeKey("OwnerNFT", []string{nft.OwnerID, nft.TokenID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(ownerNFTKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store owner NFT index: %v", err)
	}

	// Certificate by issuer org
	issuerCertKey, err := ctx.GetStub().CreateCompositeKey("IssuerCert", []string{certificate.Issuer.IssuerID, certificate.CertificateID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(issuerCertKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store issuer cert index: %v", err)
	}

	// NFT by certificate
	certNFTKey, err := ctx.GetStub().CreateCompositeKey("CertNFT", []string{certificate.CertificateID, nft.TokenID})
	if err != nil {
		return fmt.Errorf("failed to create composite key: %v", err)
	}
	err = ctx.GetStub().PutState(certNFTKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store cert NFT index: %v", err)
	}

	// Index by transaction ID for verification
	txCertKey, err := ctx.GetStub().CreateCompositeKey("TxCert", []string{txID, certificate.CertificateID})
	if err != nil {
		return fmt.Errorf("failed to create tx composite key: %v", err)
	}
	err = ctx.GetStub().PutState(txCertKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store tx cert index: %v", err)
	}

	return nil
}

// GetCertificate retrieves a certificate by ID
func (s *SmartContract) GetCertificate(ctx contractapi.TransactionContextInterface, certificateID string) (*Certificate, error) {
	certBytes, err := ctx.GetStub().GetState("CERT_" + certificateID)
	if err != nil {
		return nil, fmt.Errorf("failed to read certificate: %v", err)
	}
	if certBytes == nil {
		return nil, fmt.Errorf("certificate %s does not exist", certificateID)
	}

	var certificate Certificate
	err = json.Unmarshal(certBytes, &certificate)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal certificate: %v", err)
	}

	return &certificate, nil
}

// GetNFT retrieves an NFT by token ID
func (s *SmartContract) GetNFT(ctx contractapi.TransactionContextInterface, tokenID string) (*NFT, error) {
	nftBytes, err := ctx.GetStub().GetState("NFT_" + tokenID)
	if err != nil {
		return nil, fmt.Errorf("failed to read NFT: %v", err)
	}
	if nftBytes == nil {
		return nil, fmt.Errorf("NFT %s does not exist", tokenID)
	}

	var nft NFT
	err = json.Unmarshal(nftBytes, &nft)
	if err != nil {
		return nil, fmt.Errorf("failed to unmarshal NFT: %v", err)
	}

	return &nft, nil
}

// GetNFTByCertificate retrieves the NFT associated with a certificate
func (s *SmartContract) GetNFTByCertificate(ctx contractapi.TransactionContextInterface, certificateID string) (*NFT, error) {
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("CertNFT", []string{certificateID})
	if err != nil {
		return nil, fmt.Errorf("failed to query NFT by certificate: %v", err)
	}
	defer resultsIterator.Close()

	if resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			return nil, err
		}

		if len(compositeKeyParts) >= 2 {
			tokenID := compositeKeyParts[1]
			return s.GetNFT(ctx, tokenID)
		}
	}

	return nil, fmt.Errorf("no NFT found for certificate %s", certificateID)
}

// GetCertificatesByOwner retrieves all certificates owned by a user
func (s *SmartContract) GetCertificatesByOwner(ctx contractapi.TransactionContextInterface, ownerID string) ([]*Certificate, error) {
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("OwnerCert", []string{ownerID})
	if err != nil {
		return nil, fmt.Errorf("failed to query certificates: %v", err)
	}
	defer resultsIterator.Close()

	var certificates []*Certificate
	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			continue
		}

		if len(compositeKeyParts) >= 2 {
			certificateID := compositeKeyParts[1]
			certificate, err := s.GetCertificate(ctx, certificateID)
			if err != nil {
				continue
			}
			certificates = append(certificates, certificate)
		}
	}

	return certificates, nil
}

// GetNFTsByOwner retrieves all NFTs owned by a user
func (s *SmartContract) GetNFTsByOwner(ctx contractapi.TransactionContextInterface, ownerID string) ([]*NFT, error) {
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("OwnerNFT", []string{ownerID})
	if err != nil {
		return nil, fmt.Errorf("failed to query NFTs: %v", err)
	}
	defer resultsIterator.Close()

	var nfts []*NFT
	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			continue
		}

		if len(compositeKeyParts) >= 2 {
			tokenID := compositeKeyParts[1]
			nft, err := s.GetNFT(ctx, tokenID)
			if err != nil {
				continue
			}
			nfts = append(nfts, nft)
		}
	}

	return nfts, nil
}

// GetCertificatesByIssuer retrieves all certificates issued by an organization
func (s *SmartContract) GetCertificatesByIssuer(ctx contractapi.TransactionContextInterface, issuerID string) ([]*Certificate, error) {
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("IssuerCert", []string{issuerID})
	if err != nil {
		return nil, fmt.Errorf("failed to query certificates: %v", err)
	}
	defer resultsIterator.Close()

	var certificates []*Certificate
	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			continue
		}

		if len(compositeKeyParts) >= 2 {
			certificateID := compositeKeyParts[1]
			certificate, err := s.GetCertificate(ctx, certificateID)
			if err != nil {
				continue
			}
			certificates = append(certificates, certificate)
		}
	}

	return certificates, nil
}

// ============== NFT Transfer Functions ==============

// TransferNFT transfers ownership of a transferable NFT
func (s *SmartContract) TransferNFT(ctx contractapi.TransactionContextInterface, tokenID string, newOwnerID string, newOwnerName string) error {
	clientID, _, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	// Get the NFT
	nft, err := s.GetNFT(ctx, tokenID)
	if err != nil {
		return err
	}

	// Check if NFT is transferable
	if !nft.Transferable {
		return fmt.Errorf("NFT %s is not transferable (soulbound)", tokenID)
	}

	// Check if NFT is active
	if nft.Status != "ACTIVE" {
		return fmt.Errorf("NFT %s is not active", tokenID)
	}

	// Get transaction timestamp
	txTimestamp, err := ctx.GetStub().GetTxTimestamp()
	if err != nil {
		return fmt.Errorf("failed to get transaction timestamp: %v", err)
	}
	timestamp := time.Unix(txTimestamp.Seconds, int64(txTimestamp.Nanos)).UTC().Format(time.RFC3339)
	txID := ctx.GetStub().GetTxID()

	// Store previous owner in history
	nft.PreviousOwners = append(nft.PreviousOwners, nft.CurrentOwner)

	// Remove old owner's composite key
	oldOwnerNFTKey, err := ctx.GetStub().CreateCompositeKey("OwnerNFT", []string{nft.OwnerID, nft.TokenID})
	if err != nil {
		return fmt.Errorf("failed to create old owner composite key: %v", err)
	}
	err = ctx.GetStub().DelState(oldOwnerNFTKey)
	if err != nil {
		return fmt.Errorf("failed to delete old owner NFT index: %v", err)
	}

	// Also update certificate owner composite key
	oldOwnerCertKey, err := ctx.GetStub().CreateCompositeKey("OwnerCert", []string{nft.OwnerID, nft.CertificateID})
	if err != nil {
		return fmt.Errorf("failed to create old owner cert composite key: %v", err)
	}
	err = ctx.GetStub().DelState(oldOwnerCertKey)
	if err != nil {
		return fmt.Errorf("failed to delete old owner cert index: %v", err)
	}

	// Update NFT with new owner
	nft.OwnerID = newOwnerID
	nft.OwnerName = newOwnerName
	nft.CurrentOwner = OwnerInfo{
		OwnerID:      newOwnerID,
		OwnerName:    newOwnerName,
		OwnedAt:      timestamp,
		TransferTxID: txID,
	}
	nft.TransferCount++
	nft.LastTransferAt = timestamp
	nft.TransferTxIDs = append(nft.TransferTxIDs, txID)

	// Save updated NFT
	nftBytes, err := json.Marshal(nft)
	if err != nil {
		return err
	}
	err = ctx.GetStub().PutState("NFT_"+nft.TokenID, nftBytes)
	if err != nil {
		return fmt.Errorf("failed to update NFT: %v", err)
	}

	// Create new owner's composite keys
	newOwnerNFTKey, err := ctx.GetStub().CreateCompositeKey("OwnerNFT", []string{newOwnerID, nft.TokenID})
	if err != nil {
		return fmt.Errorf("failed to create new owner NFT composite key: %v", err)
	}
	err = ctx.GetStub().PutState(newOwnerNFTKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store new owner NFT index: %v", err)
	}

	newOwnerCertKey, err := ctx.GetStub().CreateCompositeKey("OwnerCert", []string{newOwnerID, nft.CertificateID})
	if err != nil {
		return fmt.Errorf("failed to create new owner cert composite key: %v", err)
	}
	err = ctx.GetStub().PutState(newOwnerCertKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store new owner cert index: %v", err)
	}

	// Create transfer record
	transferRecord := TransferRecord{
		DocType:       "transfer",
		RecordID:      fmt.Sprintf("TRF-%s-%d", tokenID, nft.TransferCount),
		TokenID:       tokenID,
		FromOwnerID:   nft.PreviousOwners[len(nft.PreviousOwners)-1].OwnerID,
		FromOwnerName: nft.PreviousOwners[len(nft.PreviousOwners)-1].OwnerName,
		ToOwnerID:     newOwnerID,
		ToOwnerName:   newOwnerName,
		TransferAt:    timestamp,
		TxID:          txID,
	}

	transferBytes, err := json.Marshal(transferRecord)
	if err != nil {
		return err
	}
	err = ctx.GetStub().PutState("TRANSFER_"+transferRecord.RecordID, transferBytes)
	if err != nil {
		return fmt.Errorf("failed to store transfer record: %v", err)
	}

	// Create composite key for transfer by token
	transferKey, err := ctx.GetStub().CreateCompositeKey("TokenTransfer", []string{tokenID, transferRecord.RecordID})
	if err != nil {
		return fmt.Errorf("failed to create transfer composite key: %v", err)
	}
	err = ctx.GetStub().PutState(transferKey, []byte{0x00})
	if err != nil {
		return fmt.Errorf("failed to store transfer index: %v", err)
	}

	_ = clientID // For audit trail
	return nil
}

// GetNFTTransferHistory retrieves the transfer history of an NFT
func (s *SmartContract) GetNFTTransferHistory(ctx contractapi.TransactionContextInterface, tokenID string) (*NFTHistory, error) {
	// Get the NFT
	nft, err := s.GetNFT(ctx, tokenID)
	if err != nil {
		return nil, err
	}

	// Get transfer records
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("TokenTransfer", []string{tokenID})
	if err != nil {
		return nil, fmt.Errorf("failed to query transfer records: %v", err)
	}
	defer resultsIterator.Close()

	var transferRecords []TransferRecord
	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			continue
		}

		if len(compositeKeyParts) >= 2 {
			recordID := compositeKeyParts[1]
			recordBytes, err := ctx.GetStub().GetState("TRANSFER_" + recordID)
			if err != nil {
				continue
			}
			var record TransferRecord
			err = json.Unmarshal(recordBytes, &record)
			if err != nil {
				continue
			}
			transferRecords = append(transferRecords, record)
		}
	}

	// Get blockchain history
	historyIterator, err := ctx.GetStub().GetHistoryForKey("NFT_" + tokenID)
	if err != nil {
		return nil, fmt.Errorf("failed to get NFT history: %v", err)
	}
	defer historyIterator.Close()

	var blockchainHistory []map[string]interface{}
	for historyIterator.HasNext() {
		response, err := historyIterator.Next()
		if err != nil {
			return nil, err
		}

		record := map[string]interface{}{
			"txId":      response.TxId,
			"timestamp": time.Unix(response.Timestamp.Seconds, int64(response.Timestamp.Nanos)).Format(time.RFC3339),
			"isDelete":  response.IsDelete,
		}

		if len(response.Value) > 0 {
			var nftValue NFT
			json.Unmarshal(response.Value, &nftValue)
			record["value"] = nftValue
		}

		blockchainHistory = append(blockchainHistory, record)
	}

	return &NFTHistory{
		NFT:               nft,
		TransferRecords:   transferRecords,
		BlockchainHistory: blockchainHistory,
	}, nil
}

// RevokeCertificate revokes a certificate and invalidates its NFT
func (s *SmartContract) RevokeCertificate(ctx contractapi.TransactionContextInterface, certificateID string) error {
	clientID, mspID, err := s.getClientIdentity(ctx)
	if err != nil {
		return err
	}

	certificate, err := s.GetCertificate(ctx, certificateID)
	if err != nil {
		return err
	}

	if certificate.Issuer.MSPID != mspID {
		return fmt.Errorf("unauthorized: only the issuing organization can revoke this certificate")
	}

	if certificate.Status == "REVOKED" {
		return fmt.Errorf("certificate is already revoked")
	}

	certificate.Status = "REVOKED"

	certBytes, err := json.Marshal(certificate)
	if err != nil {
		return err
	}
	err = ctx.GetStub().PutState("CERT_"+certificateID, certBytes)
	if err != nil {
		return fmt.Errorf("failed to update certificate: %v", err)
	}

	// Find and invalidate associated NFT
	nft, err := s.GetNFTByCertificate(ctx, certificateID)
	if err == nil && nft != nil {
		nft.Status = "INVALID"
		nftBytes, err := json.Marshal(nft)
		if err != nil {
			return err
		}
		err = ctx.GetStub().PutState("NFT_"+nft.TokenID, nftBytes)
		if err != nil {
			return fmt.Errorf("failed to update NFT: %v", err)
		}
	}

	_ = clientID
	return nil
}

// ============== Verification Functions ==============

// VerifyCertificate performs complete certificate verification
func (s *SmartContract) VerifyCertificate(ctx contractapi.TransactionContextInterface, certificateID string) (*VerificationResult, error) {
	result := &VerificationResult{
		Valid:      false,
		VerifiedAt: time.Now().UTC().Format(time.RFC3339),
	}

	certificate, err := s.GetCertificate(ctx, certificateID)
	if err != nil {
		result.Message = fmt.Sprintf("Certificate not found: %v", err)
		return result, nil
	}
	result.Certificate = certificate

	if certificate.Status != "ACTIVE" {
		result.Message = fmt.Sprintf("Certificate is %s", certificate.Status)
		return result, nil
	}

	nft, err := s.GetNFTByCertificate(ctx, certificateID)
	if err == nil && nft != nil {
		result.NFT = nft
		if nft.Status != "ACTIVE" {
			result.Message = fmt.Sprintf("NFT is %s", nft.Status)
			return result, nil
		}
	}

	result.Valid = true
	result.Message = "Certificate is valid and active"

	return result, nil
}

// VerifyNFT verifies an NFT and its associated certificate
func (s *SmartContract) VerifyNFT(ctx contractapi.TransactionContextInterface, tokenID string) (*VerificationResult, error) {
	result := &VerificationResult{
		Valid:      false,
		VerifiedAt: time.Now().UTC().Format(time.RFC3339),
	}

	nft, err := s.GetNFT(ctx, tokenID)
	if err != nil {
		result.Message = fmt.Sprintf("NFT not found: %v", err)
		return result, nil
	}
	result.NFT = nft

	if nft.Status != "ACTIVE" {
		result.Message = fmt.Sprintf("NFT is %s", nft.Status)
		return result, nil
	}

	certificate, err := s.GetCertificate(ctx, nft.CertificateID)
	if err != nil {
		result.Message = fmt.Sprintf("Associated certificate not found: %v", err)
		return result, nil
	}
	result.Certificate = certificate

	if certificate.Status != "ACTIVE" {
		result.Message = fmt.Sprintf("Associated certificate is %s", certificate.Status)
		return result, nil
	}

	result.Valid = true
	result.Message = "NFT and certificate are valid and active"

	return result, nil
}

// VerifyByTransactionId verifies a certificate by its blockchain transaction ID
func (s *SmartContract) VerifyByTransactionId(ctx contractapi.TransactionContextInterface, txID string) (*VerificationResult, error) {
	result := &VerificationResult{
		Valid:      false,
		VerifiedAt: time.Now().UTC().Format(time.RFC3339),
	}

	// Find certificate by transaction ID
	resultsIterator, err := ctx.GetStub().GetStateByPartialCompositeKey("TxCert", []string{txID})
	if err != nil {
		result.Message = fmt.Sprintf("Failed to query by transaction ID: %v", err)
		return result, nil
	}
	defer resultsIterator.Close()

	if resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			result.Message = fmt.Sprintf("Failed to get result: %v", err)
			return result, nil
		}

		_, compositeKeyParts, err := ctx.GetStub().SplitCompositeKey(response.Key)
		if err != nil {
			result.Message = fmt.Sprintf("Failed to parse key: %v", err)
			return result, nil
		}

		if len(compositeKeyParts) >= 2 {
			certificateID := compositeKeyParts[1]
			return s.VerifyCertificate(ctx, certificateID)
		}
	}

	result.Message = "No certificate found for this transaction ID"
	return result, nil
}

// ============== Query Functions ==============

// GetCertificateHistory retrieves the history of a certificate
func (s *SmartContract) GetCertificateHistory(ctx contractapi.TransactionContextInterface, certificateID string) ([]map[string]interface{}, error) {
	resultsIterator, err := ctx.GetStub().GetHistoryForKey("CERT_" + certificateID)
	if err != nil {
		return nil, fmt.Errorf("failed to get certificate history: %v", err)
	}
	defer resultsIterator.Close()

	var history []map[string]interface{}
	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var certificate Certificate
		if len(response.Value) > 0 {
			json.Unmarshal(response.Value, &certificate)
		}

		record := map[string]interface{}{
			"txId":      response.TxId,
			"timestamp": time.Unix(response.Timestamp.Seconds, int64(response.Timestamp.Nanos)).Format(time.RFC3339),
			"isDelete":  response.IsDelete,
			"value":     certificate,
		}
		history = append(history, record)
	}

	return history, nil
}

// QueryCertificates performs a rich query on certificates
func (s *SmartContract) QueryCertificates(ctx contractapi.TransactionContextInterface, queryString string) ([]*Certificate, error) {
	resultsIterator, err := ctx.GetStub().GetQueryResult(queryString)
	if err != nil {
		return nil, fmt.Errorf("failed to execute query: %v", err)
	}
	defer resultsIterator.Close()

	var certificates []*Certificate
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var certificate Certificate
		err = json.Unmarshal(queryResponse.Value, &certificate)
		if err != nil {
			continue
		}
		certificates = append(certificates, &certificate)
	}

	return certificates, nil
}

// QueryCertificatesWithPagination performs paginated query on certificates
func (s *SmartContract) QueryCertificatesWithPagination(ctx contractapi.TransactionContextInterface, queryString string, pageSize int32, bookmark string) (*PaginatedResult, error) {
	resultsIterator, responseMetadata, err := ctx.GetStub().GetQueryResultWithPagination(queryString, pageSize, bookmark)
	if err != nil {
		return nil, fmt.Errorf("failed to execute paginated query: %v", err)
	}
	defer resultsIterator.Close()

	var certificates []*Certificate
	for resultsIterator.HasNext() {
		queryResponse, err := resultsIterator.Next()
		if err != nil {
			return nil, err
		}

		var certificate Certificate
		err = json.Unmarshal(queryResponse.Value, &certificate)
		if err != nil {
			continue
		}
		certificates = append(certificates, &certificate)
	}

	return &PaginatedResult{
		Records:    certificates,
		TotalCount: int(responseMetadata.FetchedRecordsCount),
		PageSize:   int(pageSize),
		Bookmark:   responseMetadata.Bookmark,
		HasMore:    responseMetadata.Bookmark != "",
	}, nil
}

// SearchCertificates searches certificates with filters
func (s *SmartContract) SearchCertificates(ctx contractapi.TransactionContextInterface, searchType string, searchValue string, status string, pageSize int32, bookmark string) (*PaginatedResult, error) {
	var queryString string

	selector := map[string]interface{}{
		"docType": "certificate",
	}

	if status != "" {
		selector["status"] = status
	}

	switch searchType {
	case "type":
		selector["type"] = searchValue
	case "issuer":
		selector["issuer.issuerId"] = searchValue
	case "recipient":
		selector["recipient.recipientId"] = searchValue
	case "title":
		selector["title"] = map[string]interface{}{
			"$regex": fmt.Sprintf("(?i)%s", searchValue),
		}
	default:
		// Search by certificate ID
		selector["certificateId"] = searchValue
	}

	queryBytes, _ := json.Marshal(map[string]interface{}{"selector": selector})
	queryString = string(queryBytes)

	return s.QueryCertificatesWithPagination(ctx, queryString, pageSize, bookmark)
}

// ============== Statistics Functions ==============

// GetStatsByOrg retrieves statistics for an organization
func (s *SmartContract) GetStatsByOrg(ctx contractapi.TransactionContextInterface, orgID string) (map[string]interface{}, error) {
	certs, err := s.GetCertificatesByIssuer(ctx, orgID)
	if err != nil {
		return nil, err
	}

	activeCerts := 0
	revokedCerts := 0
	transferableCerts := 0
	nonTransferableCerts := 0

	for _, cert := range certs {
		if cert.Status == "ACTIVE" {
			activeCerts++
		} else {
			revokedCerts++
		}
	}

	// Count NFT types
	for _, cert := range certs {
		nft, err := s.GetNFTByCertificate(ctx, cert.CertificateID)
		if err == nil && nft != nil {
			if nft.Transferable {
				transferableCerts++
			} else {
				nonTransferableCerts++
			}
		}
	}

	users, err := s.GetUsersByOrg(ctx, orgID)
	if err != nil {
		return nil, err
	}

	templates, err := s.GetTemplatesByOrg(ctx, orgID)
	if err != nil {
		return nil, err
	}

	stats := map[string]interface{}{
		"totalCertificates":   len(certs),
		"activeCertificates":  activeCerts,
		"revokedCertificates": revokedCerts,
		"transferableNFTs":    transferableCerts,
		"nonTransferableNFTs": nonTransferableCerts,
		"totalUsers":          len(users),
		"totalTemplates":      len(templates),
	}

	return stats, nil
}

// ============== Main ==============

func main() {
	chaincode, err := contractapi.NewChaincode(&SmartContract{})
	if err != nil {
		log.Panicf("Error creating certificate platform chaincode: %v", err)
	}

	ccid := os.Getenv("CHAINCODE_ID")
	address := os.Getenv("CHAINCODE_SERVER_ADDRESS")

	if ccid != "" && address != "" {
		log.Printf("Starting chaincode as a service: CCID=%s, Address=%s", ccid, address)

		server := &shim.ChaincodeServer{
			CCID:    ccid,
			Address: address,
			CC:      chaincode,
			TLSProps: shim.TLSProperties{
				Disabled: true,
			},
		}

		if err := server.Start(); err != nil {
			log.Panicf("Error starting chaincode server: %v", err)
		}
	} else {
		log.Println("Starting chaincode in traditional mode")
		if err := chaincode.Start(); err != nil {
			log.Panicf("Error starting chaincode: %v", err)
		}
	}
}
