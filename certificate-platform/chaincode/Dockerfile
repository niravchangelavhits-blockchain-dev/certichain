# Chaincode-as-a-Service (CCaaS) Dockerfile
# Multi-stage build for optimized image size

# Build stage
FROM golang:1.21-alpine AS builder

# Install build dependencies
RUN apk add --no-cache git

# Set working directory
WORKDIR /chaincode

# Copy go mod files first for better caching
COPY go.mod go.sum* ./

# Download dependencies
RUN go mod download

# Copy source code
COPY . .

# Build the chaincode binary
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o chaincode .

# Production stage
FROM alpine:3.19

# Add ca-certificates for HTTPS
RUN apk --no-cache add ca-certificates

# Create non-root user for security
RUN addgroup -S chaincode && adduser -S chaincode -G chaincode

WORKDIR /chaincode

# Copy binary from builder
COPY --from=builder /chaincode/chaincode .

# Change ownership to non-root user
RUN chown -R chaincode:chaincode /chaincode

# Switch to non-root user
USER chaincode

# Expose chaincode server port
EXPOSE 9999

# Set environment variables
ENV CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999
ENV CHAINCODE_ID=""

# Run chaincode
CMD ["./chaincode"]
